import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createDeviceEngine } from '@/sync'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'

let db
let engine

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  return ['notes']
})

const addNoteAndTag = passThroughWrite('add_note_and_tag', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  await tx.exec('insert into tags (label) values (?)', [args.label])
  return ['notes', 'tags']
})

const touchNothing = passThroughWrite('touch_nothing', 1, async () => [])

const write_error = new Error('apply failed')

const failing = passThroughWrite('failing', 1, async () => {
  throw write_error
})

function pulled(seq, body) {
  return {
    seq,
    change_id: crypto.randomUUID(),
    write_name: 'add_note',
    format: 1,
    args: { body },
    recorded_at: '2026-12-19T00:00:00Z'
  }
}

beforeEach(async () => {
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  await db.exec('create table notes (body text)')
  await db.exec('create table tags (label text)')
  engine = createDeviceEngine(db, { addNote, addNoteAndTag, touchNothing, failing })
})

afterEach(async () => {
  await db.close()
})

describe('the write port', () => {
  test('has one call per registered write, under the key it was given', () => {
    expect(Object.keys(engine.writes).sort()).toEqual([
      'addNote',
      'addNoteAndTag',
      'failing',
      'touchNothing'
    ])
  })

  test('a call applies and logs the write for the member', async () => {
    const result = await engine.writes.addNote('member-a', { body: 'hello' })

    expect(result).toEqual({ change_id: result.change_id, tables: ['notes'], logged: true })
    expect(await unsentIds(engine.sync)).toEqual([result.change_id])
  })

  test('two writes under one name are refused when the engine is built', () => {
    const again = passThroughWrite('add_note', 2, addNote.apply)

    expect(() => createDeviceEngine(db, { addNote, again })).toThrow(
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
    expect(listener).toHaveBeenCalledWith(['notes', 'tags'])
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

    await engine.sync.applyPulledPage('member-a', [pulled(1, 'pulled')])

    expect(listener).toHaveBeenCalledWith(['notes'])
  })
})

describe('logged changes', () => {
  test('a new change is announced with its member id, even one touching no tables', async () => {
    const listener = vi.fn()
    engine.sync.onLogged(listener)

    await engine.writes.addNote('member-b', { body: 'sent' })
    await engine.writes.touchNothing('member-a', null)

    expect(listener.mock.calls).toEqual([['member-b'], ['member-a']])
  })

  test('a failed write is not announced', async () => {
    const listener = vi.fn()
    engine.sync.onLogged(listener)

    await expect(engine.writes.failing('member-a', {})).rejects.toBe(write_error)

    expect(listener).not.toHaveBeenCalled()
  })

  test('a throwing listener does not fail the write', async () => {
    engine.sync.onLogged(() => {
      throw new Error('listener failed')
    })

    const result = await engine.writes.addNote('member-a', { body: 'saved' })

    expect(result.logged).toBe(true)
  })
})

describe('the sync port', () => {
  test('reads the unsent log, removes sent entries and announces the removal', async () => {
    const listener = vi.fn()
    engine.sync.onSent(listener)
    const first = await engine.writes.addNote('member-a', { body: 'one' })
    const second = await engine.writes.addNote('member-a', { body: 'two' })

    await engine.sync.removeSent([first.change_id])

    expect(await unsentIds(engine.sync)).toEqual([second.change_id])
    expect(listener).toHaveBeenCalledOnce()
  })

  test('removing nothing is not announced', async () => {
    const listener = vi.fn()
    engine.sync.onSent(listener)

    await engine.sync.removeSent([])

    expect(listener).not.toHaveBeenCalled()
  })

  test('applies a pulled page and advances the member cursor', async () => {
    const applied = await engine.sync.applyPulledPage('member-a', [pulled(4, 'pulled')])

    expect(applied).toEqual({ tables: ['notes'], blocked: false })
    expect(await engine.sync.readCursor('member-a')).toBe(4)
    expect(await engine.sync.readCursor('member-b')).toBe(0)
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
