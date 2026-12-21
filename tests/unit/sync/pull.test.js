import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { eq, sql } from 'drizzle-orm'

import { driverError } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { createDeviceEngine } from '@/sync/engine'
import { PULL_PAGE_LIMIT } from '@/sync/pull'
import { changeUpgrades } from '@/sync/upgrades'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { cursorOf, lastUnsentId, undoJournal, unsentIds } from '@tests/helpers/unsent-changes.js'
import { noteTables, notes as notesTable, tags as tagsTable } from '@tests/helpers/note-tables.js'
import { watchProbes } from '@tests/helpers/watch-probes.js'

let db
let engine
let sync
let current
let probes

const sendMock = vi.fn()
const pullMock = vi.fn()

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  const row = { id: args.id, body: args.body }
  const set = { body: args.body }

  await tx
    .insert(notesTable)
    .values(row)
    .onConflictDoUpdate({ target: notesTable.id, set })
    .catch(driverError)
})

const editNote = passThroughWrite('edit_note', 2, async (tx, args) => {
  const same_id = eq(notesTable.id, args.id)

  await tx.update(notesTable).set({ body: args.body }).where(same_id).catch(driverError)
})

const appendNote = passThroughWrite('append_note', 1, async (tx, args) => {
  const same_id = eq(notesTable.id, args.id)
  const body = sql`${notesTable.body} || ${args.suffix}`

  await tx.update(notesTable).set({ body }).where(same_id).catch(driverError)
})

const tagNote = passThroughWrite('tag_note', 1, async (tx, args) => {
  await tx.insert(tagsTable).values({ note_id: args.id }).catch(driverError)
})

const removeNote = passThroughWrite('remove_note', 1, async (tx, args) => {
  await tx.delete(notesTable).where(eq(notesTable.id, args.id)).catch(driverError)
})

const failing = passThroughWrite('failing', 1, async () => {
  throw new Error('apply failed')
})

let seq = 0

function entry(write_name, args, overrides = {}) {
  seq += 1
  return pulledEntry({ seq, write_name, args, ...overrides })
}

function page(entries, has_more = false) {
  return { entries, has_more }
}

function queuePages(...pages) {
  for (const next of pages) pullMock.mockResolvedValueOnce(next)
}

async function notes() {
  return db.query('select id, body from notes order by id')
}

async function journalCount() {
  const rows = await undoJournal(db)
  return rows.length
}

async function cursor(member_id = 'member-a') {
  const rows = await db.query('select last_seq from sync_cursors where member_id = ?', [member_id])
  return rows[0]?.last_seq
}

async function recordEdit(id, body, member_id = 'member-a') {
  await engine.writes.editNote(member_id, { id, body })
  return lastUnsentId(db, member_id)
}

function pull(member_id = 'member-a') {
  current = member_id
  return sync.pass()
}

function apply(entries, during = async () => {}) {
  pullMock.mockImplementationOnce(async () => {
    await during()
    return page(entries)
  })
  return pull()
}

beforeEach(async () => {
  seq = 0
  pullMock.mockReset()
  pullMock.mockResolvedValue(page([]))
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades())
  await db.exec('create table notes (id text primary key, body text)')
  await db.exec(
    'create table tags (note_id text references notes(id) on delete cascade, label text)'
  )
  engine = await createDeviceEngine(db, {
    writes: { addNote, editNote, appendNote, tagNote, removeNote, failing },
    tables: noteTables
  })
  current = null
  sendMock.mockReset()
  sendMock.mockRejectedValue(new Error('offline'))
  probes = watchProbes(engine, [notesTable, tagsTable])
  sync = startFakeSync(engine, { send: sendMock, pull: pullMock, member: () => current })
})

afterEach(async () => {
  sync.stop()
  await db.close()
})

describe('applying a pulled page', () => {
  test('applies entries in log order', async () => {
    await apply([
      entry('add_note', { id: 'n1', body: 'first' }),
      entry('add_note', { id: 'n1', body: 'second' })
    ])

    expect(sync.halts).not.toHaveBeenCalled()
    expect(await notes()).toEqual([{ id: 'n1', body: 'second' }])
  })

  test('advances the cursor to the last applied seq', async () => {
    await apply([entry('add_note', { id: 'n1', body: 'a' })])

    expect(await cursor()).toBe(1)
    expect(await cursorOf(db, 'member-a')).toBe(1)
  })

  test('replays unsent changes on top of the page', async () => {
    let before

    await apply([entry('add_note', { id: 'n1', body: 'server' })], async () => {
      await engine.writes.addNote('member-a', { id: 'n1', body: 'local' })
      before = await unsentIds(db)
    })

    expect(await notes()).toEqual([{ id: 'n1', body: 'local' }])
    expect(await unsentIds(db)).toEqual(before)
  })

  test('replay keeps log order', async () => {
    await apply([entry('add_note', { id: 'n1', body: 'server' })], async () => {
      await recordEdit('n1', 'earlier')
      await recordEdit('n1', 'later')
    })

    expect(await notes()).toEqual([{ id: 'n1', body: 'later' }])
  })

  test('drops an unsent change the page already holds and does not replay it', async () => {
    pullMock.mockImplementationOnce(async () => {
      const sent = await recordEdit('n1', 'local')

      return page([
        entry('add_note', { id: 'n1', body: 'server' }),
        entry('edit_note', { id: 'n1', body: 'local' }, { change_id: sent }),
        entry('edit_note', { id: 'n1', body: 'newer' })
      ])
    })

    await pull()

    expect(await unsentIds(db)).toEqual([])
    expect(await notes()).toEqual([{ id: 'n1', body: 'newer' }])
  })

  test('a pulled entry that is still unsent applies once, in page order, and leaves the log', async () => {
    await apply([entry('add_note', { id: 'n1', body: 'a' })])

    pullMock.mockImplementationOnce(async () => {
      await engine.writes.appendNote('member-a', { id: 'n1', suffix: 'L' })
      const sent = await lastUnsentId(db)

      return page([
        entry('append_note', { id: 'n1', suffix: 'R' }),
        entry('append_note', { id: 'n1', suffix: 'L' }, { change_id: sent }),
        entry('append_note', { id: 'n1', suffix: 'S' })
      ])
    })
    await pull()

    expect(await notes()).toEqual([{ id: 'n1', body: 'aRLS' }])
    expect(await unsentIds(db)).toEqual([])
  })

  test('each replayed change is journaled again against the new rows', async () => {
    let before
    await apply([entry('add_note', { id: 'n1', body: 'base' })])

    await apply([entry('edit_note', { id: 'n1', body: 'server' })], async () => {
      await recordEdit('n1', 'earlier')
      await recordEdit('n1', 'later')
      before = await journalCount()
    })

    expect(before).toBe(2)
    expect(await journalCount()).toBe(before)
  })

  test('stops before an unknown write name', async () => {
    await apply([
      entry('add_note', { id: 'n1', body: 'a' }),
      entry('mystery', {}),
      entry('add_note', { id: 'n2', body: 'b' })
    ])

    expect(sync.halts).toHaveBeenCalledOnce()
    expect(probes.reruns()).toEqual({ notes: 1 })
    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })

  test('stops before a newer format', async () => {
    await apply([
      entry('add_note', { id: 'n1', body: 'a' }),
      entry('edit_note', { id: 'n1', body: 'b' }, { format: 3 })
    ])

    expect(sync.halts).toHaveBeenCalledOnce()
    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })

  test('applies an older format as-is', async () => {
    await apply([
      entry('add_note', { id: 'n1', body: 'a' }),
      entry('edit_note', { id: 'n1', body: 'b' }, { format: 1 })
    ])

    expect(sync.halts).not.toHaveBeenCalled()
    expect(await notes()).toEqual([{ id: 'n1', body: 'b' }])
  })

  test('a blocked first entry applies nothing and re-runs no read', async () => {
    await apply([entry('mystery', {}), entry('add_note', { id: 'n1', body: 'a' })])

    expect(sync.halts).toHaveBeenCalledOnce()
    expect(await notes()).toEqual([])
    expect(await cursor()).toBeUndefined()
    expect(probes.reruns()).toEqual({})
  })

  test('a failed apply rolls back the whole page and re-runs no read', async () => {
    await apply([entry('add_note', { id: 'n1', body: 'a' }), entry('failing', {})])

    expect(await notes()).toEqual([])
    expect(await cursor()).toBeUndefined()

    await apply([entry('add_note', { id: 'n2', body: 'b' })])
    await vi.waitFor(() => expect(probes.reruns()).toHaveProperty('notes'))
    expect(probes.reruns()).toEqual({ notes: 1 })
  })

  test("leaves another member's cursor and unsent log alone", async () => {
    const theirs = await recordEdit('n9', 'theirs', 'member-b')

    await apply([entry('add_note', { id: 'n1', body: 'a' }, { change_id: theirs })])

    expect(await cursor('member-b')).toBeUndefined()
    expect(await unsentIds(db, 'member-b')).toEqual([theirs])
  })

  test('re-applying the same entries gives the same rows', async () => {
    const entries = [
      entry('add_note', { id: 'n1', body: 'a' }),
      entry('add_note', { id: 'n2', body: 'b' })
    ]
    await apply(entries)
    const first = await notes()

    await db.exec('delete from sync_cursors')
    await apply(entries)

    expect(await notes()).toEqual(first)
  })

  test('skips entries at or below the cursor', async () => {
    const older = entry('add_note', { id: 'n1', body: 'old' })
    const newer = entry('add_note', { id: 'n1', body: 'new' })
    await apply([older, newer])
    probes.reset()

    await apply([older])

    expect(probes.reruns()).toEqual({})
    expect(await notes()).toEqual([{ id: 'n1', body: 'new' }])
    expect(await cursor()).toBe(2)
  })

  test('re-runs the reads of the applied tables once', async () => {
    await apply([entry('add_note', { id: 'n1', body: 'a' }), entry('tag_note', { id: 'n1' })])

    expect(probes.reruns()).toEqual({ notes: 1, tags: 1 })
  })

  test('a pulled removal re-runs the reads of the tables that cascade from it', async () => {
    await apply([entry('add_note', { id: 'n1', body: 'a' }), entry('tag_note', { id: 'n1' })])
    probes.reset()

    await apply([entry('remove_note', { id: 'n1' })])

    expect(probes.reruns()).toEqual({ notes: 1, tags: 1 })
  })

  test('a page whose entries touch no row re-runs no read', async () => {
    await apply([
      entry('edit_note', { id: 'missing', body: 'a' }),
      entry('remove_note', { id: 'gone' })
    ])

    expect(await cursor()).toBe(2)
    expect(probes.reruns()).toEqual({})
  })
})

describe('pulling a member', () => {
  test('applies a fetched page and stays caught up', async () => {
    queuePages(page([entry('add_note', { id: 'n1', body: 'a' })]))

    await pull()

    expect(sync.halts).not.toHaveBeenCalled()
    expect(probes.reruns()).toEqual({ notes: 1 })
    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
  })

  test('pages until has_more is false, asking after the last seq', async () => {
    queuePages(
      page(
        [entry('add_note', { id: 'n1', body: 'a' }), entry('add_note', { id: 'n2', body: 'b' })],
        true
      ),
      page([entry('add_note', { id: 'n3', body: 'c' })])
    )

    await pull()

    expect(pullMock.mock.calls).toEqual([
      [0, PULL_PAGE_LIMIT],
      [2, PULL_PAGE_LIMIT]
    ])
    expect(await notes()).toHaveLength(3)
  })

  test('starts the next pull from the stored cursor', async () => {
    queuePages(page([entry('add_note', { id: 'n1', body: 'a' })]))
    await pull()

    queuePages(page([entry('add_note', { id: 'n2', body: 'b' })]))
    await pull()

    expect(await cursor()).toBe(2)
    expect(pullMock.mock.calls[1]).toEqual([1, PULL_PAGE_LIMIT])
  })

  test('a blocked page halts the member and fetches no more', async () => {
    queuePages(
      page([entry('add_note', { id: 'n1', body: 'a' }), entry('mystery', {})], true),
      page([entry('add_note', { id: 'n2', body: 'b' })])
    )

    await pull()

    expect(sync.halts).toHaveBeenCalledWith('member-a')
    expect(probes.reruns()).toEqual({ notes: 1 })
    expect(pullMock).toHaveBeenCalledTimes(1)
  })

  test('a failed page keeps earlier pages', async () => {
    queuePages(
      page([entry('add_note', { id: 'n1', body: 'a' })], true),
      page([entry('add_note', { id: 'n2', body: 'b' }), entry('failing', {})])
    )

    await pull()

    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })

  test('re-runs the reads of every table touched across pages', async () => {
    queuePages(
      page([entry('add_note', { id: 'n1', body: 'a' })], true),
      page([entry('tag_note', { id: 'n1' })])
    )

    await pull()

    expect(probes.reruns()).toEqual({ notes: 1, tags: 1 })
  })

  test('fetches nothing with no member followed', async () => {
    await pull(null)

    expect(pullMock).not.toHaveBeenCalled()
  })

  test('stops without applying a page fetched after the member changed', async () => {
    pullMock.mockImplementationOnce(async () =>
      page([entry('add_note', { id: 'n1', body: 'a' })], true)
    )
    pullMock.mockImplementationOnce(async () => {
      current = null
      return page([entry('add_note', { id: 'n2', body: 'theirs' })])
    })

    await pull()

    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })
})
