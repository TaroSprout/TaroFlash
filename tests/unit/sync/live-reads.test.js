import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { getTableName } from 'drizzle-orm'
import { readOnly } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { createLiveReads } from '@/sync/live-reads'
import { changeUpgrades } from '@/sync/upgrades'
import { changeTransactions } from '@tests/helpers/change-transactions.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { noteTables, notes, tags } from '@tests/helpers/note-tables.js'

let db
let transactions
let reads
let run
let listener

function deferred() {
  let resolve
  const promise = new Promise((done) => (resolve = done))
  return { promise, resolve }
}

function watchNotes(...args) {
  return reads.watch({ tables: [notes], run }, { member_id: 'member-a', args }, listener)
}

function touch(...tables) {
  return transactions.change(async (tx) => {
    for (const table of tables) await tx.exec(`insert into ${getTableName(table)} default values`)
  })
}

beforeEach(async () => {
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades())
  await db.exec('create table notes (body text)')
  await db.exec('create table tags (note_id integer, label text)')
  transactions = await changeTransactions(db, noteTables)
  reads = createLiveReads(readOnly(db), transactions)
  run = vi.fn(async (reader, member_id, ...args) => ({ member_id, args }))
  listener = vi.fn()
})

afterEach(async () => {
  await db.close()
})

describe('watching a read', () => {
  test('runs it straight away with the reader, member id and arguments', async () => {
    watchNotes('deck-1', 7)
    await flushPromises()

    expect(run).toHaveBeenCalledWith(expect.anything(), 'member-a', 'deck-1', 7)
    expect(listener).toHaveBeenCalledWith({ data: { member_id: 'member-a', args: ['deck-1', 7] } })
  })

  test('a read that selects gets rows from the database', async () => {
    await db.exec("insert into notes (body) values ('hello')")
    run.mockImplementation((reader) => reader.query('select body from notes'))

    watchNotes()
    await flushPromises()

    expect(listener).toHaveBeenCalledWith({ data: [{ body: 'hello' }] })
  })

  test('a read that tries to write gets an error and writes nothing', async () => {
    await db.exec("insert into notes (body) values ('kept')")
    run.mockImplementation((reader) => reader.exec('delete from notes'))

    watchNotes()
    await flushPromises()

    expect(listener).toHaveBeenCalledWith({ error: expect.any(Error) })
    expect(await db.query('select body from notes')).toEqual([{ body: 'kept' }])
  })
})

describe('touched tables', () => {
  test('a touch naming one of its tables re-runs it', async () => {
    watchNotes()
    await flushPromises()

    await touch(tags, notes)
    await flushPromises()

    expect(run).toHaveBeenCalledTimes(2)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  test('a touch naming none of its tables does not re-run it', async () => {
    watchNotes()
    await flushPromises()

    await touch(tags)
    await flushPromises()

    expect(run).toHaveBeenCalledOnce()
  })
})

describe('overlapping runs', () => {
  test('the newest run wins when an older one resolves later', async () => {
    const older = deferred()
    const newer = deferred()
    watchNotes()
    await flushPromises()
    run.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)

    await touch(notes)
    await touch(notes)
    newer.resolve(['newer'])
    await flushPromises()
    older.resolve(['older'])
    await flushPromises()

    expect(listener).toHaveBeenLastCalledWith({ data: ['newer'] })
    expect(listener).not.toHaveBeenCalledWith({ data: ['older'] })
  })
})

describe('errors', () => {
  test('a run that throws delivers the error, and the next touch recovers', async () => {
    const cause = new Error('boom')
    run.mockRejectedValueOnce(cause)

    watchNotes()
    await flushPromises()
    expect(listener).toHaveBeenLastCalledWith({ error: cause })

    await touch(notes)
    await flushPromises()

    expect(listener).toHaveBeenLastCalledWith({ data: { member_id: 'member-a', args: [] } })
  })
})

describe('unsubscribing', () => {
  test('a touch after unsubscribing does not re-run', async () => {
    const unsubscribe = watchNotes()
    await flushPromises()

    unsubscribe()
    await touch(notes)
    await flushPromises()

    expect(run).toHaveBeenCalledOnce()
  })

  test('a run already in flight never delivers', async () => {
    const pending = deferred()
    run.mockReturnValueOnce(pending.promise)
    const unsubscribe = watchNotes()

    unsubscribe()
    pending.resolve(['late'])
    await flushPromises()

    expect(listener).not.toHaveBeenCalled()
  })
})
