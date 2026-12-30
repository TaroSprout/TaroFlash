import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { driverError } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { defineWrite } from '@/sync'
import { createDeviceEngine } from '@/sync/engine'
import { changeUpgrades } from '@/sync/upgrades'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { columnValues } from '@tests/helpers/query-rows.js'
import { cursorOf, undoJournal, unsentEntries, unsentIds } from '@tests/helpers/unsent-changes.js'
import { noteTables, notes, tags } from '@tests/helpers/note-tables.js'
import { watchProbe, watchProbes } from '@tests/helpers/watch-probes.js'

let db
let engine
let sync

const sendMock = vi.fn()
const pullMock = vi.fn()

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.insert(notes).values({ body: args.body }).catch(driverError)
})

const addNoteAndTag = passThroughWrite('add_note_and_tag', 1, async (tx, args) => {
  await tx.insert(notes).values({ body: args.body }).catch(driverError)
  await tx.insert(tags).values({ label: args.label }).catch(driverError)
})

const removeNotes = passThroughWrite('remove_notes', 1, async (tx) => {
  await tx.delete(notes).catch(driverError)
})

const touchNothing = passThroughWrite('touch_nothing', 1, async () => {})

const answerNote = defineWrite({
  name: 'answer_note',
  format: 1,
  build: (ctx, input) => input,
  apply: async () => {},
  respond: (args) => ({ echoed: args.body })
})

const write_error = new Error('apply failed')

const failing = passThroughWrite('failing', 1, async () => {
  throw write_error
})

const addUnlessBad = passThroughWrite('add_unless_bad', 1, async (tx, args) => {
  await tx.insert(notes).values({ body: args.body }).catch(driverError)
  if (args.body === 'bad') throw write_error
})

const THREE_NOTES = [{ body: 'one' }, { body: 'two' }, { body: 'three' }]

const FAILS_LAST = [{ body: 'one' }, { body: 'two' }, { body: 'bad' }]

function noteBodies() {
  return columnValues(db, 'select body from notes order by id')
}

function nextTurn() {
  return new Promise((resolve) => setImmediate(resolve))
}

async function startQuietSync() {
  await startSync().follow('member-a')
  sendMock.mockClear()
  pullMock.mockClear()
}

function pulled(seq, body) {
  return pulledEntry({ seq, write_name: 'add_note', args: { body } })
}

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }) => ({ change_id })))
}

function startSync() {
  sync = startFakeSync(engine, { send: sendMock, pull: pullMock })
  return sync
}

beforeEach(async () => {
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades())
  await db.exec('create table notes (id integer primary key, body text)')
  await db.exec(
    'create table tags (note_id integer references notes(id) on delete cascade, label text)'
  )
  engine = await createDeviceEngine(db, {
    writes: {
      addNote,
      addNoteAndTag,
      addUnlessBad,
      answerNote,
      removeNotes,
      touchNothing,
      failing
    },
    tables: noteTables
  })
  sync = null
  sendMock.mockReset()
  sendMock.mockImplementation(echo)
  pullMock.mockReset()
  pullMock.mockResolvedValue({ entries: [], has_more: false })
})

afterEach(async () => {
  sync?.stop()
  await db.close()
})

describe('the write port', () => {
  test('has one call per registered write, under the key it was given', () => {
    expect(Object.keys(engine.writes).sort()).toEqual([
      'addNote',
      'addNoteAndTag',
      'addUnlessBad',
      'answerNote',
      'failing',
      'removeNotes',
      'touchNothing'
    ])
  })

  test('a call applies and logs the write for the member', async () => {
    const probes = watchProbes(engine, [notes, tags])

    await engine.writes.addNote('member-a', { body: 'hello' })

    expect(probes.reruns()).toEqual({ notes: 1 })
    expect(await unsentIds(db)).toHaveLength(1)
  })

  test('a call hands back the response its write declares, worked out from the stored args', async () => {
    const response = await engine.writes.answerNote('member-a', { body: 'hello' })

    expect(response).toEqual({ echoed: 'hello' })
  })

  test('a call to a write that declares no response resolves to nothing', async () => {
    const response = await engine.writes.addNote('member-a', { body: 'hello' })

    expect(response).toBeUndefined()
  })

  test("a call never hands back the engine's change bookkeeping", async () => {
    const response = await engine.writes.answerNote('member-a', { body: 'hello' })

    expect(Object.keys(response)).toEqual(['echoed'])
  })

  test('two writes under one name are refused when the engine is built', async () => {
    const again = passThroughWrite('add_note', 2, addNote.apply)

    const writes = { addNote, again }

    await expect(createDeviceEngine(db, { writes, tables: noteTables })).rejects.toThrow(
      'write add_note is registered twice'
    )
  })
})

describe('the batch port', () => {
  test('has one call per registered write, under the same keys as the write port', () => {
    expect(Object.keys(engine.batches)).toEqual(Object.keys(engine.writes))
  })

  test('applies and logs each item as its own change, in list order', async () => {
    await engine.batches.addNote('member-a', THREE_NOTES)

    const entries = await unsentEntries(db)
    const change_ids = new Set(entries.map((entry) => entry.change_id))
    expect(await noteBodies()).toEqual(['one', 'two', 'three'])
    expect(entries.map((entry) => entry.args)).toEqual(THREE_NOTES)
    expect(entries.map((entry) => entry.write_name)).toEqual(['add_note', 'add_note', 'add_note'])
    expect(change_ids.size).toBe(3)
  })

  test('hands back the response of each item in list order', async () => {
    const responses = await engine.batches.answerNote('member-a', THREE_NOTES)

    expect(responses).toEqual([{ echoed: 'one' }, { echoed: 'two' }, { echoed: 'three' }])
  })

  test('hands back undefined for each item of a write that declares no response', async () => {
    const responses = await engine.batches.addNote('member-a', THREE_NOTES)

    expect(responses).toEqual([undefined, undefined, undefined])
  })

  test('re-runs each read of a touched table once for the whole list', async () => {
    const probes = watchProbes(engine, [notes, tags])

    await engine.batches.addNote('member-a', THREE_NOTES)
    await flushPromises()

    expect(probes.reruns()).toEqual({ notes: 1 })
  })

  test('starts one pass that sends every item together and pulls once', async () => {
    await startQuietSync()

    await engine.batches.addNote('member-a', THREE_NOTES)
    await vi.waitFor(() => expect(pullMock).toHaveBeenCalled())
    await nextTurn()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(sendMock.mock.calls[0][0].map((change) => change.args)).toEqual(THREE_NOTES)
    expect(pullMock).toHaveBeenCalledOnce()
  })

  test('a failure on a later item leaves no row, log entry or undo journal', async () => {
    await expect(engine.batches.addUnlessBad('member-a', FAILS_LAST)).rejects.toBe(write_error)

    expect(await noteBodies()).toEqual([])
    expect(await unsentIds(db)).toEqual([])
    expect(await undoJournal(db)).toEqual([])
  })

  test('a failure on a later item re-runs no read and starts no pass', async () => {
    await startQuietSync()
    const probes = watchProbes(engine, [notes, tags])

    await expect(engine.batches.addUnlessBad('member-a', FAILS_LAST)).rejects.toBe(write_error)
    await nextTurn()

    expect(probes.reruns()).toEqual({})
    expect(sendMock).not.toHaveBeenCalled()
    expect(pullMock).not.toHaveBeenCalled()
  })

  test('an empty list resolves to an empty list without a transaction or a pass', async () => {
    await startQuietSync()
    const transaction = vi.spyOn(db, 'transaction')

    const responses = await engine.batches.addNote('member-a', [])
    await nextTurn()

    expect(responses).toEqual([])
    expect(transaction).not.toHaveBeenCalled()
    expect(pullMock).not.toHaveBeenCalled()
  })
})

describe('touched tables', () => {
  test('a write re-runs once every read of a table it touched', async () => {
    const probes = watchProbes(engine, [notes, tags])

    await engine.writes.addNoteAndTag('member-a', { body: 'note', label: 'tag' })

    expect(probes.reruns()).toEqual({ notes: 1, tags: 1 })
  })

  test('a write re-runs no read of a table it did not touch', async () => {
    const probes = watchProbes(engine, [notes, tags])

    await engine.writes.addNote('member-a', { body: 'note' })

    expect(probes.reruns()).toEqual({ notes: 1 })
  })

  test('a removal re-runs the reads of the tables that cascade from it', async () => {
    await engine.writes.addNote('member-a', { body: 'doomed' })
    await db.exec("insert into tags (note_id, label) select id, 'kept' from notes")
    const probes = watchProbes(engine, [notes, tags])

    await engine.writes.removeNotes('member-a', null)

    expect(probes.reruns()).toEqual({ notes: 1, tags: 1 })
  })

  test('a failed write and a write touching nothing re-run no read', async () => {
    const probes = watchProbes(engine, [notes, tags])

    await expect(engine.writes.failing('member-a', {})).rejects.toBe(write_error)
    await engine.writes.touchNothing('member-a', null)
    await engine.writes.removeNotes('member-a', null)

    expect(probes.reruns()).toEqual({})
  })

  test('a throwing watch listener neither fails the write nor silences later reads', async () => {
    const throwing = watchProbe(engine, [notes])
    throwing.listener.mockImplementation(() => {
      throw new Error('listener failed')
    })
    const later = watchProbe(engine, [notes])

    await engine.writes.addNote('member-a', { body: 'saved' })
    await flushPromises()

    expect(await unsentIds(db)).toHaveLength(1)
    expect(later.reruns()).toBe(1)
    expect(later.listener).toHaveBeenCalledTimes(2)
  })

  test('an unsubscribed read does not re-run', async () => {
    const probe = watchProbe(engine, [notes])

    probe.unsubscribe()
    await engine.writes.addNote('member-a', { body: 'quiet' })

    expect(probe.reruns()).toBe(0)
  })

  test('an applied pulled page re-runs the reads of its tables', async () => {
    const probes = watchProbes(engine, [notes, tags])

    pullMock.mockResolvedValueOnce({ entries: [pulled(1, 'pulled')], has_more: false })
    await startSync().follow('member-a')

    expect(probes.reruns()).toEqual({ notes: 1 })
  })
})

describe('logged changes', () => {
  test('a new change kicks a pass for the followed member, even one touching no tables', async () => {
    await startSync().follow('member-a')
    pullMock.mockClear()

    await engine.writes.touchNothing('member-a', null)

    await vi.waitFor(() => expect(pullMock).toHaveBeenCalledOnce())
  })

  test('a failed write kicks no pass', async () => {
    await startSync().follow('member-a')
    pullMock.mockClear()

    await expect(engine.writes.failing('member-a', {})).rejects.toBe(write_error)
    await new Promise((resolve) => setImmediate(resolve))

    expect(pullMock).not.toHaveBeenCalled()
  })

  test('a failing pass does not fail the write', async () => {
    sendMock.mockRejectedValue(new Error('network'))
    await startSync().follow('member-a')

    await expect(engine.writes.addNote('member-a', { body: 'saved' })).resolves.toBeUndefined()
  })
})

describe('startSync', () => {
  test('sends what was logged and applies a pulled page for the followed member', async () => {
    await engine.writes.addNote('member-a', { body: 'one' })
    const made = await unsentIds(db)
    pullMock.mockResolvedValueOnce({ entries: [pulled(4, 'pulled')], has_more: false })

    await startSync().follow('member-a')

    expect(sendMock.mock.calls[0][0].map((change) => change.change_id)).toEqual(made)
    expect(await unsentIds(db)).toEqual([])
    expect(await cursorOf(db, 'member-a')).toBe(4)
    expect(await cursorOf(db, 'member-b')).toBe(0)
  })

  test('a second start while one is running throws', () => {
    startSync()

    expect(() => engine.startSync({})).toThrow('sync is already running on this engine')
  })

  test('after stopping, writes kick nothing and a restart works', async () => {
    const first = startSync()
    await first.follow('member-a')
    first.stop()
    pullMock.mockClear()

    await engine.writes.addNote('member-a', { body: 'quiet' })
    await new Promise((resolve) => setImmediate(resolve))
    expect(pullMock).not.toHaveBeenCalled()

    await startSync().follow('member-a')
    expect(pullMock).toHaveBeenCalledOnce()
  })

  test('a stale stop from an earlier run leaves the running sync alone', async () => {
    const first = startSync()
    first.stop()
    startSync()

    first.stop()

    expect(() => engine.startSync({})).toThrow('sync is already running on this engine')
  })
})

describe('the read port', () => {
  test('a watched read selects from the device database for the member', async () => {
    await engine.writes.addNote('member-a', { body: 'read me' })
    const listener = vi.fn()
    const read = { tables: [notes], run: (db) => db.query('select body from notes') }

    engine.reads.watch(read, { member_id: 'member-a', args: [] }, listener)
    await flushPromises()

    expect(listener).toHaveBeenCalledWith({ data: [{ body: 'read me' }] })
  })

  test('a watched read that tries to write gets an error', async () => {
    const listener = vi.fn()
    const read = { tables: [notes], run: (db) => db.exec('delete from notes') }

    engine.reads.watch(read, { member_id: 'member-a', args: [] }, listener)
    await flushPromises()

    expect(listener).toHaveBeenCalledWith({ error: expect.any(Error) })
  })
})
