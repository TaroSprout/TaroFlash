import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { createDeviceEngine } from '@/sync/engine'
import { readCursor } from '@/sync/pulled-page'
import { changeUpgrades } from '@/sync/upgrades'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'
import { changed, noteTables, notes, removed, tags } from '@tests/helpers/note-tables.js'
import { namesOf } from '@tests/helpers/table-names.js'

let db
let engine
let sync

const sendMock = vi.fn()
const pullMock = vi.fn()

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  return changed(notes)
})

const addNoteAndTag = passThroughWrite('add_note_and_tag', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  await tx.exec('insert into tags (label) values (?)', [args.label])
  return changed(notes, tags)
})

const removeNotes = passThroughWrite('remove_notes', 1, async (tx) => {
  await tx.exec('delete from notes')
  return removed(notes)
})

const touchNothing = passThroughWrite('touch_nothing', 1, async () => changed())

const write_error = new Error('apply failed')

const failing = passThroughWrite('failing', 1, async () => {
  throw write_error
})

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
  await db.exec('create table notes (body text)')
  await db.exec('create table tags (label text)')
  engine = createDeviceEngine(db, {
    writes: { addNote, addNoteAndTag, removeNotes, touchNothing, failing },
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
      'failing',
      'removeNotes',
      'touchNothing'
    ])
  })

  test('a call applies and logs the write for the member', async () => {
    const result = await engine.writes.addNote('member-a', { body: 'hello' })

    expect(result.logged).toBe(true)
    expect(namesOf(result.tables)).toEqual(['notes'])
    expect(await unsentIds(db)).toEqual([result.change_id])
  })

  test('two writes under one name are refused when the engine is built', () => {
    const again = passThroughWrite('add_note', 2, addNote.apply)

    const writes = { addNote, again }

    expect(() => createDeviceEngine(db, { writes, tables: noteTables })).toThrow(
      'write add_note is registered twice'
    )
  })
})

describe('touched tables', () => {
  test('a listener hears a write once with every table it touched', async () => {
    const listener = vi.fn()
    engine.reads.onTouched(listener)

    await engine.writes.addNoteAndTag('member-a', { body: 'note', label: 'tag' })

    expect(listener).toHaveBeenCalledOnce()
    expect(namesOf(listener.mock.calls[0][0])).toEqual(['notes', 'tags'])
  })

  test('a removal is announced and returned with the tables that cascade from it', async () => {
    const listener = vi.fn()
    engine.reads.onTouched(listener)

    const result = await engine.writes.removeNotes('member-a', null)

    expect(namesOf(listener.mock.calls[0][0])).toEqual(['notes', 'tags'])
    expect(namesOf(result.tables)).toEqual(['notes', 'tags'])
  })

  test('a failed write and a write touching nothing are not announced', async () => {
    const listener = vi.fn()
    engine.reads.onTouched(listener)

    await expect(engine.writes.failing('member-a', {})).rejects.toBe(write_error)
    await engine.writes.touchNothing('member-a', null)

    expect(listener).not.toHaveBeenCalled()
  })

  test('a throwing listener neither fails the write nor silences later listeners', async () => {
    const later = vi.fn()
    engine.reads.onTouched(() => {
      throw new Error('listener failed')
    })
    engine.reads.onTouched(later)

    const result = await engine.writes.addNote('member-a', { body: 'saved' })

    expect(result.logged).toBe(true)
    expect(later).toHaveBeenCalledOnce()
  })

  test('an unsubscribed listener hears nothing', async () => {
    const listener = vi.fn()
    const off = engine.reads.onTouched(listener)

    off()
    await engine.writes.addNote('member-a', { body: 'quiet' })

    expect(listener).not.toHaveBeenCalled()
  })

  test('an applied pulled page is announced', async () => {
    const listener = vi.fn()
    engine.reads.onTouched(listener)

    pullMock.mockResolvedValueOnce({ entries: [pulled(1, 'pulled')], has_more: false })
    await startSync().follow('member-a')

    expect(namesOf(listener.mock.calls[0][0])).toEqual(['notes'])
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

    const result = await engine.writes.addNote('member-a', { body: 'saved' })

    expect(result.logged).toBe(true)
  })
})

describe('startSync', () => {
  test('sends what was logged and applies a pulled page for the followed member', async () => {
    const made = await engine.writes.addNote('member-a', { body: 'one' })
    pullMock.mockResolvedValueOnce({ entries: [pulled(4, 'pulled')], has_more: false })

    await startSync().follow('member-a')

    expect(sendMock.mock.calls[0][0].map((change) => change.change_id)).toEqual([made.change_id])
    expect(await unsentIds(db)).toEqual([])
    expect(await readCursor(db, 'member-a')).toBe(4)
    expect(await readCursor(db, 'member-b')).toBe(0)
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
  test('the reader runs selects against the device database', async () => {
    await engine.writes.addNote('member-a', { body: 'read me' })

    const rows = await engine.reads.reader.query('select body from notes')

    expect(rows).toEqual([{ body: 'read me' }])
  })

  test('the reader refuses writes', async () => {
    await expect(engine.reads.reader.exec('delete from notes')).rejects.toThrow()
    await expect(engine.reads.reader.values('delete from notes')).rejects.toThrow()
  })
})
