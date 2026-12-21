import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { eq, sql } from 'drizzle-orm'
import { primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'

import { driverError, typedQueries } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { createDeviceEngine } from '@/sync/engine'
import { changeUpgrades } from '@/sync/upgrades'
import { changeTransactions } from '@tests/helpers/change-transactions.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { noteTables, notes, tags } from '@tests/helpers/note-tables.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { heardTables } from '@tests/helpers/table-names.js'
import {
  cursorOf,
  lastUnsentId,
  memberLog,
  pendingEntries,
  seedUnsent,
  undoJournal,
  undoJournalOps
} from '@tests/helpers/unsent-changes.js'

const pairs = sqliteTable('pairs', { a: text('a'), b: text('b'), v: text('v') }, (table) => [
  primaryKey({ columns: [table.a, table.b] })
])

const marks = sqliteTable('marks', { label: text('label') })

const TABLES = [...noteTables, pairs, marks]

const SCHEMA = [
  'create table if not exists notes (id text primary key, body text)',
  'create table if not exists tags (note_id text references notes(id) on delete cascade, label text)',
  'create table if not exists pairs (a text, b text, v text, primary key (a, b))',
  'create table if not exists marks (label text)'
]

async function snapshot(queries) {
  const rowid = sql`rowid`
  return {
    notes: await queries.select().from(notes).orderBy(notes.id),
    tags: await queries.select().from(tags).orderBy(rowid),
    pairs: await queries.select().from(pairs).orderBy(pairs.a, pairs.b),
    marks: await queries.select({ rowid, label: marks.label }).from(marks).orderBy(rowid)
  }
}

const peekMock = vi.fn()

const WRITES = {
  touchNothing: passThroughWrite('touch_nothing', 1, async () => {}),
  peek: passThroughWrite('peek', 1, async (tx) => {
    const seen = await snapshot(tx)
    peekMock(seen)
  }),
  addNote: passThroughWrite('add_note', 1, async (tx, args) => {
    await tx.insert(notes).values(args).catch(driverError)
  }),
  editNote: passThroughWrite('edit_note', 1, async (tx, { id, body }) => {
    await tx.update(notes).set({ body }).where(eq(notes.id, id)).catch(driverError)
  }),
  appendNote: passThroughWrite('append_note', 1, async (tx, { id, suffix }) => {
    const body = sql`${notes.body} || ${suffix}`
    await tx.update(notes).set({ body }).where(eq(notes.id, id)).catch(driverError)
  }),
  editTwice: passThroughWrite('edit_twice', 1, async (tx, { id, first, second }) => {
    await tx.update(notes).set({ body: first }).where(eq(notes.id, id)).catch(driverError)
    await tx.update(notes).set({ body: second }).where(eq(notes.id, id)).catch(driverError)
  }),
  removeNote: passThroughWrite('remove_note', 1, async (tx, { id }) => {
    await tx.delete(notes).where(eq(notes.id, id)).catch(driverError)
  }),
  tagNote: passThroughWrite('tag_note', 1, async (tx, args) => {
    await tx.insert(tags).values(args).catch(driverError)
  }),
  setPair: passThroughWrite('set_pair', 1, async (tx, args) => {
    const set = { v: args.v }
    await tx
      .insert(pairs)
      .values(args)
      .onConflictDoUpdate({ target: [pairs.a, pairs.b], set })
      .catch(driverError)
  }),
  removePair: passThroughWrite('remove_pair', 1, async (tx, { a, b }) => {
    await tx.run(sql`delete from pairs where a = ${a} and b = ${b}`)
  }),
  addMark: passThroughWrite('add_mark', 1, async (tx, { label }) => {
    await tx.insert(marks).values({ label }).catch(driverError)
  }),
  renameMark: passThroughWrite('rename_mark', 1, async (tx, { from, to }) => {
    await tx.update(marks).set({ label: to }).where(eq(marks.label, from)).catch(driverError)
  }),
  removeMark: passThroughWrite('remove_mark', 1, async (tx, { label }) => {
    await tx.delete(marks).where(eq(marks.label, label)).catch(driverError)
  }),
  failing: passThroughWrite('failing', 1, async (tx) => {
    await tx.insert(notes).values({ id: 'doomed', body: 'x' }).catch(driverError)
    throw new Error('apply failed')
  })
}

const MEMBER = 'member-a'

let db
let engine
let sync
let seq

const pullMock = vi.fn()

async function openEngine(path) {
  db = openNodeDatabase(path)
  await upgradeDatabase(db, changeUpgrades())
  for (const statement of SCHEMA) await db.exec(statement)
  engine = await createDeviceEngine(db, { writes: WRITES, tables: TABLES })
  sync = startFakeSync(engine, {
    send: () => Promise.reject(new Error('offline')),
    pull: pullMock,
    member: () => MEMBER
  })
}

function entry(write_name, args, fields = {}) {
  seq += 1
  return pulledEntry({ seq, write_name, args, ...fields })
}

function pullPage(entries, during = async () => {}) {
  pullMock.mockImplementationOnce(async () => {
    await during()
    return { entries, has_more: false }
  })
  return sync.pass()
}

function logOf(transactions) {
  return memberLog(db, { tables: TABLES, writes: Object.values(WRITES), transactions })
}

async function applyDirect(entries) {
  const log = await logOf()
  return log.applyPage(MEMBER, entries)
}

function pullNothing(log) {
  return log.applyPage(MEMBER, [entry('touch_nothing', null)])
}

async function deviceState() {
  return {
    rows: await db.query('select id, body from notes order by id'),
    cursor: await cursorOf(db, MEMBER),
    pending: await pendingEntries(db, MEMBER),
    journal: await undoJournal(db)
  }
}

async function markSent(change_ids) {
  const log = await logOf()
  await log.markSent(change_ids)
}

beforeEach(async () => {
  seq = 0
  peekMock.mockReset()
  pullMock.mockReset()
  pullMock.mockResolvedValue({ entries: [], has_more: false })
  await openEngine()
})

afterEach(async () => {
  sync.stop()
  await db.close()
})

describe('journaling a write', () => {
  test('records the change in the same transaction, and a failed apply records nothing', async () => {
    await engine.writes.addNote(MEMBER, { id: 'n1', body: 'a' })
    const change_id = await lastUnsentId(db, MEMBER)

    await expect(engine.writes.failing(MEMBER, {})).rejects.toThrow('apply failed')

    expect(await undoJournal(db)).toEqual([
      { change_id, table_name: 'notes', op: 'insert', key: '{"id":"n1"}', row: null }
    ])
  })

  test('insert, update and delete each journal their op with the row as it was', async () => {
    await engine.writes.addNote(MEMBER, { id: 'n1', body: 'a' })
    await engine.writes.editNote(MEMBER, { id: 'n1', body: 'b' })
    await engine.writes.removeNote(MEMBER, { id: 'n1' })

    const rows = await undoJournal(db)
    expect(rows.map(({ op }) => op)).toEqual(['insert', 'update', 'delete'])
    expect(JSON.parse(rows[1].row)).toEqual({ id: 'n1', body: 'a' })
    expect(JSON.parse(rows[2].row)).toEqual({ id: 'n1', body: 'b' })
  })

  test('an update that touches a row twice journals both earlier rows', async () => {
    await engine.writes.addNote(MEMBER, { id: 'n1', body: 'a' })
    await engine.writes.editTwice(MEMBER, { id: 'n1', first: 'b', second: 'c' })

    const rows = await undoJournal(db)
    expect(rows.slice(1).map(({ row }) => JSON.parse(row).body)).toEqual(['a', 'b'])
  })

  test('deleting a parent journals the child rows its cascade removes', async () => {
    await engine.writes.addNote(MEMBER, { id: 'n1', body: 'a' })
    await engine.writes.tagNote(MEMBER, { note_id: 'n1', label: 'x' })
    await engine.writes.tagNote(MEMBER, { note_id: 'n1', label: 'y' })
    await engine.writes.removeNote(MEMBER, { id: 'n1' })

    expect((await undoJournalOps(db)).slice(3)).toEqual([
      'delete tags',
      'delete tags',
      'delete notes'
    ])
  })

  test('marking a change sent keeps its journal', async () => {
    await engine.writes.addNote(MEMBER, { id: 'n1', body: 'a' })
    const change_id = await lastUnsentId(db, MEMBER)
    const journal = await undoJournal(db)

    await markSent([change_id])

    expect(await undoJournal(db)).toEqual(journal)
  })

  test('settling a pulled change removes its journal', async () => {
    await engine.writes.addNote(MEMBER, { id: 'n1', body: 'a' })
    const change_id = await lastUnsentId(db, MEMBER)

    await applyDirect([entry('add_note', { id: 'n1', body: 'a' }, { change_id })])

    expect(await undoJournal(db)).toEqual([])
  })
})

describe('rewinding', () => {
  async function seedBase() {
    await pullPage([
      entry('add_note', { id: 'n1', body: 'one' }),
      entry('add_note', { id: 'n2', body: 'two' }),
      entry('tag_note', { note_id: 'n2', label: 't' }),
      entry('set_pair', { a: 'x', b: 'y', v: 'base' }),
      entry('set_pair', { a: 'x', b: 'z', v: 'gone' }),
      entry('add_mark', { label: 'm1' }),
      entry('add_mark', { label: 'm2' })
    ])
  }

  async function editEverything(member_id = MEMBER) {
    const { writes } = engine
    await writes.editNote(member_id, { id: 'n1', body: 'edited' })
    await writes.removeNote(member_id, { id: 'n2' })
    await writes.addNote(member_id, { id: 'n3', body: 'new' })
    await writes.setPair(member_id, { a: 'x', b: 'y', v: 'local' })
    await writes.removePair(member_id, { a: 'x', b: 'z' })
    await writes.setPair(member_id, { a: 'q', b: 'r', v: 'added' })
    await writes.renameMark(member_id, { from: 'm1', to: 'm1b' })
    await writes.removeMark(member_id, { label: 'm2' })
    await writes.addMark(member_id, { label: 'm3' })
  }

  test('restores every row the unsent changes touched and clears their journal', async () => {
    await seedBase()
    const base = await snapshot(typedQueries(db))
    await editEverything()
    const journal = await undoJournalOps(db)

    await applyDirect([entry('peek', null)])

    expect(peekMock.mock.calls).toEqual([[base]])
    expect(await undoJournalOps(db)).toEqual(journal)
  })

  test("leaves another member's journal alone", async () => {
    await seedBase()
    await editEverything('member-b')
    const theirs = await undoJournal(db)
    const log = await logOf()

    await pullNothing(log)

    expect(await undoJournal(db)).toEqual(theirs)
  })

  test('announces each table it restored', async () => {
    await engine.writes.addNote(MEMBER, { id: 'n1', body: 'a' })
    await engine.writes.tagNote(MEMBER, { note_id: 'n1', label: 't' })

    const transactions = await changeTransactions(db, TABLES)
    const heard = heardTables(transactions)
    const log = await logOf(transactions)

    await pullNothing(log)

    expect(heard).toEqual([['notes', 'tags']])
  })

  test('a change with no journal rewinds as nothing and still replays', async () => {
    await seedUnsent(db, MEMBER, { write_name: 'add_note', args: { id: 'n5', body: 'old' } })

    await applyDirect([entry('add_note', { id: 'n1', body: 'pulled' })])

    expect(await db.query('select id from notes order by id')).toEqual([{ id: 'n1' }, { id: 'n5' }])
    expect(await undoJournalOps(db)).toEqual(['insert notes'])
  })
})

describe('pulling over unsent changes', () => {
  test('applies the page under the unsent change, not on top of it', async () => {
    await pullPage([entry('add_note', { id: 'n1', body: 'a' })])

    await pullPage([entry('append_note', { id: 'n1', suffix: 'R' })], () =>
      engine.writes.appendNote(MEMBER, { id: 'n1', suffix: 'L' })
    )

    expect(await db.query('select body from notes')).toEqual([{ body: 'aRL' }])
  })

  test('every live read emission across the pull includes the unsent edit', async () => {
    await pullPage([entry('add_note', { id: 'n1', body: 'a' })])
    const listener = vi.fn()
    const read = { tables: [notes], run: (reader) => reader.query('select body from notes') }
    const stop = engine.reads.watch(read, { member_id: MEMBER, args: [] }, listener)
    await vi.waitFor(() => expect(listener).toHaveBeenCalled())

    await pullPage([entry('append_note', { id: 'n1', suffix: 'R' })], () =>
      engine.writes.appendNote(MEMBER, { id: 'n1', suffix: 'L' })
    )
    await vi.waitFor(() => expect(listener.mock.lastCall[0].data).toEqual([{ body: 'aRL' }]))
    stop()

    const bodies = listener.mock.calls.map(([outcome]) => outcome.data[0].body)
    expect(bodies[0]).toBe('a')
    expect(bodies.slice(1).every((body) => body.endsWith('L'))).toBe(true)
  })

  test('an unsent change made before a reload is taken back and put back after it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'rewind-'))
    const path = join(dir, 'device.db')
    sync.stop()
    await db.close()
    await openEngine(path)
    await pullPage([entry('add_note', { id: 'n1', body: 'a' })])
    await engine.writes.appendNote(MEMBER, { id: 'n1', suffix: 'L' })
    sync.stop()
    await db.close()

    await openEngine(path)
    await applyDirect([entry('append_note', { id: 'n1', suffix: 'R' })])

    expect(await db.query('select body from notes')).toEqual([{ body: 'aRL' }])
    rmSync(dir, { recursive: true, force: true })
  })
})

describe('pulling over sent changes', () => {
  async function sendAppend(suffix) {
    await engine.writes.appendNote(MEMBER, { id: 'n1', suffix })
    const change_id = await lastUnsentId(db, MEMBER)
    await markSent([change_id])
    return change_id
  }

  test('a sent change survives a page of only earlier entries and settles once with its own copy', async () => {
    await applyDirect([entry('add_note', { id: 'n1', body: 'a' })])
    const change_id = await sendAppend('L')

    await applyDirect([entry('add_note', { id: 'n2', body: 'b' })])

    expect(await db.query("select body from notes where id = 'n1'")).toEqual([{ body: 'aL' }])
    expect(await undoJournalOps(db)).toEqual(['update notes'])

    await applyDirect([entry('append_note', { id: 'n1', suffix: 'L' }, { change_id })])

    expect(await db.query("select body from notes where id = 'n1'")).toEqual([{ body: 'aL' }])
    expect(await undoJournal(db)).toEqual([])
  })

  test('a sent append lands after an earlier foreign append, each applied once', async () => {
    await applyDirect([entry('add_note', { id: 'n1', body: 'a' })])
    const change_id = await sendAppend('L')

    await applyDirect([
      entry('append_note', { id: 'n1', suffix: 'R' }),
      entry('append_note', { id: 'n1', suffix: 'L' }, { change_id })
    ])

    expect(await db.query('select body from notes')).toEqual([{ body: 'aRL' }])
  })
})

describe('a page that cannot land', () => {
  beforeEach(async () => {
    await applyDirect([entry('add_note', { id: 'n1', body: 'a' })])
    await engine.writes.appendNote(MEMBER, { id: 'n1', suffix: 'L' })
  })

  test('a pending change with an unknown write name fails the page and changes nothing', async () => {
    await seedUnsent(db, MEMBER, { write_name: 'mystery' })
    const before = await deviceState()

    await expect(applyDirect([entry('append_note', { id: 'n1', suffix: 'R' })])).rejects.toThrow(
      'pending write mystery is not known'
    )

    expect(await deviceState()).toEqual(before)
  })

  test('a page failing partway changes nothing, and the next good page lands under the edit', async () => {
    const good = entry('append_note', { id: 'n1', suffix: 'R' })
    const before = await deviceState()

    await expect(applyDirect([good, entry('failing', {})])).rejects.toThrow('apply failed')

    expect(await deviceState()).toEqual(before)

    await applyDirect([good])

    expect(await db.query('select body from notes')).toEqual([{ body: 'aRL' }])
    expect(await cursorOf(db, MEMBER)).toBe(good.seq)
  })
})

describe('overlapping pages', () => {
  test('the same page applied twice at once applies once', async () => {
    await applyDirect([entry('add_note', { id: 'n1', body: 'a' })])
    const page = [entry('append_note', { id: 'n1', suffix: 'R' })]
    const log = await logOf()

    await Promise.all([log.applyPage(MEMBER, page), log.applyPage(MEMBER, page)])

    expect(await db.query('select body from notes')).toEqual([{ body: 'aR' }])
  })
})
