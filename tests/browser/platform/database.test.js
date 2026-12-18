import { describe, test, expect } from 'vite-plus/test'
import { openDatabase, DanglingForeignKeyError, DatabaseBusyError } from '@/platform/database'
import { changeUpgrades } from '@/sync'

function uniqueName(label) {
  return `${label}-${crypto.randomUUID()}`
}

async function tableNames(db) {
  const rows = await db.query("select name from sqlite_master where type = 'table' order by name")
  return rows.map((row) => row.name)
}

async function version(db) {
  const [row] = await db.query('PRAGMA user_version')
  return row.user_version
}

const parentAndChild = {
  version: 1,
  statements: [
    'create table decks (id integer primary key); create table cards (id integer primary key, deck_id integer references decks (id))'
  ]
}

describe('openDatabase in a real worker', () => {
  test('rows survive closing and reopening in a fresh worker', async () => {
    const name = uniqueName('persist')

    const first = await openDatabase(name, [])
    await first.exec('create table notes (body text)')
    await first.exec('insert into notes values (?)', ['kept'])
    await first.close()

    const second = await openDatabase(name, [])
    const rows = await second.query('select body from notes')
    await second.close()

    expect(rows).toEqual([{ body: 'kept' }])
  })

  test('a second open of the same database is busy until the first closes', async () => {
    const name = uniqueName('busy')

    const first = await openDatabase(name, [])
    await expect(openDatabase(name, [])).rejects.toBeInstanceOf(DatabaseBusyError)

    await first.exec('create table notes (body text)')
    await first.exec('insert into notes values (?)', ['still works'])
    expect(await first.query('select body from notes')).toEqual([{ body: 'still works' }])
    await first.close()

    const reopened = await openDatabase(name, [])
    expect(await reopened.query('select body from notes')).toEqual([{ body: 'still works' }])
    await reopened.close()
  })
})

describe('generated upgrades in a real worker', () => {
  test('a new database gets the unsent log at version 1, and a reopen keeps it', async () => {
    const name = uniqueName('unsent')
    const first = await openDatabase(name, changeUpgrades)
    const created = await tableNames(first)
    const created_at = await version(first)
    await first.exec(
      "insert into unsent_changes (change_id, member_id, write_name, format, args) values ('c1', 'm', 'w', 1, '{}')"
    )
    await first.close()

    const second = await openDatabase(name, changeUpgrades)
    const rows = await second.query('select change_id from unsent_changes')
    const reopened_at = await version(second)
    await second.close()

    expect(created).toContain('unsent_changes')
    expect(created_at).toBe(1)
    expect(rows).toEqual([{ change_id: 'c1' }])
    expect(reopened_at).toBe(1)
  })

  test('a multi-statement upgrade runs fully, enforces foreign keys, and a dangling one changes nothing', async () => {
    const name = uniqueName('fk')
    const dangling = { version: 2, statements: ['insert into cards values (1, 404)'] }

    const first = await openDatabase(name, [parentAndChild])
    const tables = await tableNames(first)
    const [pragma] = await first.query('PRAGMA foreign_keys')
    const refused = first.exec('insert into cards values (1, 404)')
    await expect(refused).rejects.toThrow(/FOREIGN KEY/)
    await first.close()

    const failed = openDatabase(name, [parentAndChild, dangling])
    await expect(failed).rejects.toMatchObject({ name: DanglingForeignKeyError.name })

    const reopened = await openDatabase(name, [parentAndChild])
    const rows = await reopened.query('select * from cards')
    const stored = await version(reopened)
    await reopened.close()

    expect(tables).toEqual(['cards', 'decks'])
    expect(pragma.foreign_keys).toBe(1)
    expect(rows).toEqual([])
    expect(stored).toBe(1)
  })
})
