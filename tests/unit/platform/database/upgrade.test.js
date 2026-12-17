import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createDatabase } from '@/platform/database/database'
import { DatabaseNewerThanAppError } from '@/platform/database/errors'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { nodeConnection, openNodeDatabase } from '@tests/helpers/node-database.js'

let db

function logStep(version) {
  return {
    version,
    up: vi.fn(async (tx) => {
      if (version === 1) await tx.exec('create table log (step integer)')
      await tx.exec('insert into log values (?)', [version])
    })
  }
}

function failingStep(version, error) {
  return {
    version,
    up: vi.fn(async () => {
      throw error
    })
  }
}

async function version(database) {
  const [row] = await database.query('PRAGMA user_version')
  return row.user_version
}

async function tableNames(database) {
  const rows = await database.query("select name from sqlite_master where type = 'table'")
  return rows.map((row) => row.name)
}

async function logSteps(database) {
  const rows = await database.query('select step from log order by rowid')
  return rows.map((row) => row.step)
}

function recordingDatabase() {
  const connection = nodeConnection()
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
    expect(await version(db)).toBe(3)
  })
})

describe('up to date', () => {
  test('a fresh database with no scripts runs nothing and stays at version 0', async () => {
    await upgradeDatabase(db, [])

    expect(await version(db)).toBe(0)
    expect(await tableNames(db)).toEqual([])
  })

  test('reopening an up-to-date database runs no script and opens no transaction', async () => {
    const { database, statements } = recordingDatabase()
    const scripts = [logStep(1), logStep(2)]
    await upgradeDatabase(database, scripts)
    statements.length = 0

    await upgradeDatabase(database, scripts)

    expect(scripts[0].up).toHaveBeenCalledTimes(1)
    expect(scripts[1].up).toHaveBeenCalledTimes(1)
    expect(statements).not.toContain('BEGIN')
    expect(await version(database)).toBe(2)
    await database.close()
  })
})

describe('catch-up', () => {
  test('only scripts newer than the stored version run, in order', async () => {
    const first = logStep(1)
    const second = logStep(2)
    await upgradeDatabase(db, [first, second])

    const third = logStep(3)
    const fourth = logStep(4)
    await upgradeDatabase(db, [first, second, third, fourth])

    expect(first.up).toHaveBeenCalledTimes(1)
    expect(second.up).toHaveBeenCalledTimes(1)
    expect(third.up).toHaveBeenCalledTimes(1)
    expect(fourth.up).toHaveBeenCalledTimes(1)
    expect(await logSteps(db)).toEqual([1, 2, 3, 4])
    expect(await version(db)).toBe(4)
  })
})

describe('failure', () => {
  test('a failing script rolls back every change and rejects with its error', async () => {
    const failure = new Error('script 2 broke')

    const result = upgradeDatabase(db, [logStep(1), failingStep(2, failure)])

    await expect(result).rejects.toBe(failure)
    expect(await tableNames(db)).toEqual([])
    expect(await version(db)).toBe(0)
  })

  test('the next upgrade retries from the same version once the script is fixed', async () => {
    let broken = true
    const flaky = {
      version: 2,
      up: vi.fn(async (tx) => {
        if (broken) throw new Error('not yet')
        await tx.exec('insert into log values (2)')
      })
    }
    const first = logStep(1)
    await expect(upgradeDatabase(db, [first, flaky])).rejects.toThrow('not yet')

    broken = false
    await upgradeDatabase(db, [first, flaky])

    expect(first.up).toHaveBeenCalledTimes(2)
    expect(await logSteps(db)).toEqual([1, 2])
    expect(await version(db)).toBe(2)
  })

  test('a failure partway through a catch-up keeps the earlier version', async () => {
    const scripts = [logStep(1), logStep(2)]
    await upgradeDatabase(db, scripts)

    const result = upgradeDatabase(db, [...scripts, logStep(3), failingStep(4, new Error('stop'))])

    await expect(result).rejects.toThrow('stop')
    expect(await logSteps(db)).toEqual([1, 2])
    expect(await version(db)).toBe(2)
  })
})

describe('newer database', () => {
  test('a database newer than the app refuses to upgrade and changes nothing', async () => {
    await db.exec('PRAGMA user_version = 5')
    const scripts = [logStep(1), logStep(2)]

    const result = upgradeDatabase(db, scripts)

    await expect(result).rejects.toBeInstanceOf(DatabaseNewerThanAppError)
    await expect(result).rejects.toMatchObject({ stored_version: 5, app_version: 2 })
    expect(scripts[0].up).not.toHaveBeenCalled()
    expect(scripts[1].up).not.toHaveBeenCalled()
    expect(await tableNames(db)).toEqual([])
    expect(await version(db)).toBe(5)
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
    for (const script of scripts) expect(script.up).not.toHaveBeenCalled()
    await database.close()
  })
})
