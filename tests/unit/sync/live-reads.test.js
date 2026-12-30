import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { getTableName } from 'drizzle-orm'
import { readOnly } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { createLiveReads } from '@/sync/live-reads'
import { changeUpgrades } from '@/sync/upgrades'
import { installChangeCapture } from '@/sync/change-capture'
import { createIsolatedHook } from '@/utils/event-hook'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { noteTables, notes, tags } from '@tests/helpers/note-tables.js'

let db
let capture
let reads
let run
let listener

function deferred() {
  let resolve
  let reject
  const promise = new Promise((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

function watchNotes(...args) {
  return reads.watch({ tables: [notes], run }, { member_id: 'member-a', args }, listener)
}

function touch(...tables) {
  return capture.change(async (tx) => {
    for (const table of tables) await tx.exec(`insert into ${getTableName(table)} default values`)
  })
}

beforeEach(async () => {
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades())
  await db.exec('create table notes (body text)')
  await db.exec('create table tags (note_id integer, label text)')
  capture = await installChangeCapture(db, noteTables)
  reads = createLiveReads(readOnly(db), capture)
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

describe('changes during a run', () => {
  let first
  let second

  beforeEach(() => {
    first = deferred()
    second = deferred()
    run.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
  })

  test('queue exactly one more run, and only its result is delivered', async () => {
    watchNotes()
    await touch(notes)
    await touch(notes)
    await touch(notes)
    expect(run).toHaveBeenCalledOnce()

    first.resolve(['stale'])
    await flushPromises()
    expect(run).toHaveBeenCalledTimes(2)
    expect(listener).not.toHaveBeenCalled()

    second.resolve(['latest'])
    await flushPromises()
    expect(run).toHaveBeenCalledTimes(2)
    expect(listener.mock.calls).toEqual([[{ data: ['latest'] }]])
  })

  test('drop a stale error', async () => {
    watchNotes()
    await touch(notes)

    first.reject(new Error('stale'))
    second.resolve(['latest'])
    await flushPromises()

    expect(listener.mock.calls).toEqual([[{ data: ['latest'] }]])
  })

  test('queue another run when they land during the follow-up', async () => {
    watchNotes()
    await touch(notes)
    first.resolve(['stale'])
    await flushPromises()

    await touch(notes)
    second.resolve(['stale too'])
    await flushPromises()

    expect(run).toHaveBeenCalledTimes(3)
    expect(listener.mock.calls).toEqual([[{ data: { member_id: 'member-a', args: [] } }]])
  })

  test('to other tables queue nothing', async () => {
    watchNotes()
    await touch(tags)

    first.resolve(['current'])
    await flushPromises()

    expect(run).toHaveBeenCalledOnce()
    expect(listener.mock.calls).toEqual([[{ data: ['current'] }]])
  })

  test.each([0, 1, 2, 3, 4, 5, 6])(
    'are never lost when they land %i microtasks after the run resolves',
    async (microtasks) => {
      const touched = createIsolatedHook()
      const read = { tables: [notes], run }
      createLiveReads(readOnly(db), touched).watch(
        read,
        { member_id: 'member-a', args: [] },
        listener
      )

      first.resolve(['before'])
      for (let i = 0; i < microtasks; i++) await Promise.resolve()
      void touched.emit([notes])
      second.resolve(['after'])
      await flushPromises()

      expect(listener).toHaveBeenLastCalledWith({ data: ['after'] })
    }
  )

  test('do not hold up a different live read', async () => {
    const other = vi.fn()
    const read = { tables: [notes], run: async () => ['other'] }
    watchNotes()
    reads.watch(read, { member_id: 'member-a', args: [] }, other)
    await flushPromises()

    await touch(notes)
    await flushPromises()

    expect(listener).not.toHaveBeenCalled()
    expect(other).toHaveBeenCalledTimes(2)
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

  test('a listener that throws does not stop the next touch from re-running', async () => {
    listener.mockImplementationOnce(() => {
      throw new Error('listener failed')
    })
    watchNotes()
    await flushPromises()

    await touch(notes)
    await flushPromises()

    expect(run).toHaveBeenCalledTimes(2)
    expect(listener).toHaveBeenCalledTimes(2)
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

  test('a queued run is cancelled and nothing is delivered', async () => {
    const pending = deferred()
    run.mockReturnValueOnce(pending.promise)
    const unsubscribe = watchNotes()
    await touch(notes)

    unsubscribe()
    pending.resolve(['late'])
    await flushPromises()

    expect(run).toHaveBeenCalledOnce()
    expect(listener).not.toHaveBeenCalled()
  })
})
