import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { createDatabase } from '@/platform/database/database'
import { DanglingForeignKeyError, DatabaseNewerThanAppError } from '@/platform/database/errors'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { readPragma } from '@tests/helpers/pragma.js'
import { nodeConnection, openNodeDatabase } from '@tests/helpers/node-database.js'

let db

function logStep(version) {
  const insert = `insert into log values (${version})`
  const statements = version === 1 ? ['create table log (step integer)', insert] : [insert]

  return { version, statements }
}

function failingStep(version) {
  return { version, statements: ['insert into missing values (1)'] }
}

const parentAndChild = {
  version: 1,
  statements: [
    'create table decks (id integer primary key)',
    'create table cards (id integer primary key, deck_id integer not null references decks (id))'
  ]
}

const danglingChild = { version: 2, statements: ['insert into cards values (1, 99)'] }

async function tableNames(database) {
  const rows = await database.query("select name from sqlite_master where type = 'table'")
  return rows.map((row) => row.name)
}

async function logSteps(database) {
  const rows = await database.query('select step from log order by rowid')
  return rows.map((row) => row.step)
}

function recordingDatabase(options) {
  const connection = nodeConnection(':memory:', options)
  const statements = []
  const database = createDatabase({
    ...connection,
    run: async (sql, params) => {
      statements.push(sql)
      return connection.run(sql, params)
    }
  })
  return { database, statements }
}

beforeEach(() => {
  db = openNodeDatabase()
})

afterEach(async () => {
  await db.close()
})

describe('order', () => {
  test('scripts run in number order and the version records the last', async () => {
    await upgradeDatabase(db, [logStep(1), logStep(2), logStep(3)])

    expect(await logSteps(db)).toEqual([1, 2, 3])
    expect(await readPragma(db, 'user_version')).toBe(3)
  })

  test('every statement of a multi-statement upgrade runs', async () => {
    const upgrade = {
      version: 1,
      statements: ['create table a (x); create table b (y)', 'create table c (z)']
    }

    await upgradeDatabase(db, [upgrade])

    expect(await tableNames(db)).toEqual(['a', 'b', 'c'])
  })
})

describe('up to date', () => {
  test('a fresh database with no scripts runs nothing and stays at version 0', async () => {
    await upgradeDatabase(db, [])

    expect(await readPragma(db, 'user_version')).toBe(0)
    expect(await tableNames(db)).toEqual([])
  })

  test('reopening an up-to-date database runs no script and opens no transaction', async () => {
    const { database, statements } = recordingDatabase()
    const scripts = [logStep(1), logStep(2)]
    await upgradeDatabase(database, scripts)
    statements.length = 0

    await upgradeDatabase(database, scripts)

    expect(statements).not.toContain('BEGIN')
    expect(statements.filter((sql) => sql.startsWith('insert'))).toEqual([])
    expect(await logSteps(database)).toEqual([1, 2])
    expect(await readPragma(database, 'user_version')).toBe(2)
    await database.close()
  })
})

describe('catch-up', () => {
  test('only scripts newer than the stored version run, in order', async () => {
    const earlier = [logStep(1), logStep(2)]
    await upgradeDatabase(db, earlier)

    await upgradeDatabase(db, [...earlier, logStep(3), logStep(4)])

    expect(await logSteps(db)).toEqual([1, 2, 3, 4])
    expect(await readPragma(db, 'user_version')).toBe(4)
  })
})

describe('failure', () => {
  test('a failing script rolls back every change and rejects with its error', async () => {
    const result = upgradeDatabase(db, [logStep(1), failingStep(2)])

    await expect(result).rejects.toThrow(/missing/)
    expect(await tableNames(db)).toEqual([])
    expect(await readPragma(db, 'user_version')).toBe(0)
  })

  test('the next upgrade retries from the same version once the script is fixed', async () => {
    await expect(upgradeDatabase(db, [logStep(1), failingStep(2)])).rejects.toThrow(/missing/)

    await upgradeDatabase(db, [logStep(1), logStep(2)])

    expect(await logSteps(db)).toEqual([1, 2])
    expect(await readPragma(db, 'user_version')).toBe(2)
  })

  test('a failure partway through a catch-up keeps the earlier version', async () => {
    const scripts = [logStep(1), logStep(2)]
    await upgradeDatabase(db, scripts)

    const result = upgradeDatabase(db, [...scripts, logStep(3), failingStep(4)])

    await expect(result).rejects.toThrow(/missing/)
    expect(await logSteps(db)).toEqual([1, 2])
    expect(await readPragma(db, 'user_version')).toBe(2)
  })
})

describe('dangling foreign keys', () => {
  test('an upgrade leaving a dangling row changes nothing and rejects', async () => {
    const result = upgradeDatabase(db, [parentAndChild, danglingChild])

    await expect(result).rejects.toBeInstanceOf(DanglingForeignKeyError)
    await expect(result).rejects.toMatchObject({
      version: 2,
      violations: [{ table: 'cards', parent: 'decks' }]
    })
    expect(await tableNames(db)).toEqual([])
    expect(await readPragma(db, 'user_version')).toBe(0)
  })

  test('the same pending upgrades run on the next call once fixed', async () => {
    await upgradeDatabase(db, [parentAndChild])
    await expect(upgradeDatabase(db, [parentAndChild, danglingChild])).rejects.toThrow()

    const fixed = {
      version: 2,
      statements: ['insert into decks values (99)', ...danglingChild.statements]
    }
    await upgradeDatabase(db, [parentAndChild, fixed])

    expect(await db.query('select id, deck_id from cards')).toEqual([{ id: 1, deck_id: 99 }])
    expect(await readPragma(db, 'user_version')).toBe(2)
  })
})

describe('foreign keys after an upgrade', () => {
  let off

  beforeEach(() => {
    off = openNodeDatabase(':memory:', { enableForeignKeyConstraints: false })
  })

  afterEach(async () => {
    await off.close()
  })

  async function expectEnforced(database) {
    expect(await readPragma(database, 'foreign_keys')).toBe(1)
    await expect(database.exec('insert into cards values (5, 404)')).rejects.toThrow(/FOREIGN KEY/)
  }

  test('a connection opened with them off enforces them after a successful upgrade', async () => {
    expect(await readPragma(off, 'foreign_keys')).toBe(0)

    await upgradeDatabase(off, [parentAndChild])

    await expectEnforced(off)
  })

  test('they are enforced after a dangling-row failure', async () => {
    await upgradeDatabase(off, [parentAndChild])
    await off.exec('PRAGMA foreign_keys = OFF')

    await expect(upgradeDatabase(off, [parentAndChild, danglingChild])).rejects.toThrow()

    await expectEnforced(off)
  })

  test('they are enforced after a reopen with nothing pending', async () => {
    await upgradeDatabase(off, [parentAndChild])
    await off.exec('PRAGMA foreign_keys = OFF')

    await upgradeDatabase(off, [parentAndChild])

    await expectEnforced(off)
  })
})

describe('newer database', () => {
  test('a database newer than the app refuses to upgrade and changes nothing', async () => {
    await db.exec('PRAGMA user_version = 5')

    const result = upgradeDatabase(db, [logStep(1), logStep(2)])

    await expect(result).rejects.toBeInstanceOf(DatabaseNewerThanAppError)
    await expect(result).rejects.toMatchObject({ stored_version: 5, app_version: 2 })
    expect(await tableNames(db)).toEqual([])
    expect(await readPragma(db, 'user_version')).toBe(5)
  })
})

describe('script list', () => {
  test.each([
    ['descending', [2, 1]],
    ['duplicate', [1, 1]],
    ['zero', [0]],
    ['fractional', [1.5]]
  ])('a %s list rejects before touching the database', async (_label, versions) => {
    const { database, statements } = recordingDatabase()
    const scripts = versions.map(logStep)

    await expect(upgradeDatabase(database, scripts)).rejects.toThrow(/Upgrade version/)

    expect(statements).toEqual([])
    await database.close()
  })
})
