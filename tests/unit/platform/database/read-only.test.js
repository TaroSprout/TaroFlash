import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { readOnly } from '@/platform/database'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { columnValues } from '@tests/helpers/query-rows.js'

let db
let reader

function bodies() {
  return columnValues(db, 'select body from notes order by body')
}

beforeEach(async () => {
  db = openNodeDatabase()
  await db.exec('create table notes (body text)')
  await db.exec("insert into notes (body) values ('kept')")
  reader = readOnly(db)
})

afterEach(async () => {
  await db.close()
})

describe('readOnly', () => {
  test('passes a select through query and values', async () => {
    expect(await reader.query('select body from notes')).toEqual([{ body: 'kept' }])
    expect(await reader.values('select body from notes where body = ?', ['kept'])).toEqual([
      ['kept']
    ])
  })

  test('passes a with query and ignores case and leading space', async () => {
    const sql = '  WITH found AS (SELECT body FROM notes) SELECT body FROM found'

    expect(await reader.query(sql)).toEqual([{ body: 'kept' }])
  })

  test.each([
    "insert into notes (body) values ('new')",
    "update notes set body = 'changed'",
    'delete from notes'
  ])('refuses %s through query and values', async (sql) => {
    await expect(reader.query(sql)).rejects.toThrow()
    await expect(reader.values(sql)).rejects.toThrow()

    expect(await bodies()).toEqual(['kept'])
  })

  test.each([
    'WITH gone AS (SELECT 1) DELETE FROM notes RETURNING body',
    "with x as (select 1) insert into notes (body) values ('new') returning body",
    "with x as (select 1) update notes set body = 'changed' returning body",
    "with x as (select 1) replace into notes (body) values ('new') returning body",
    'select 1; delete from notes',
    "select body from notes;\ninsert into notes (body) values ('new')"
  ])('refuses mutating sql hidden behind a read: %s', async (sql) => {
    await expect(reader.query(sql)).rejects.toThrow()
    await expect(reader.values(sql)).rejects.toThrow()

    expect(await bodies()).toEqual(['kept'])
  })

  test('passes reads whose strings, comments or functions name a mutation', async () => {
    expect(await reader.query("select 'delete; update' as body")).toEqual([
      { body: 'delete; update' }
    ])
    expect(await reader.query("select replace(body, 'k', 'K') as body from notes")).toEqual([
      { body: 'Kept' }
    ])
    expect(await reader.query('select body from notes -- then delete\n')).toEqual([
      { body: 'kept' }
    ])
    expect(await reader.query('select body from notes;')).toEqual([{ body: 'kept' }])
  })

  test('refuses exec outright, even for a select', async () => {
    await expect(reader.exec('select 1')).rejects.toThrow()
    await expect(reader.exec('delete from notes')).rejects.toThrow()

    expect(await bodies()).toEqual(['kept'])
  })
})
