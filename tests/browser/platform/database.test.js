import { describe, test, expect } from 'vite-plus/test'
import { openDatabase, DatabaseBusyError } from '@/platform/database'

function uniqueName(label) {
  return `${label}-${crypto.randomUUID()}`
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
