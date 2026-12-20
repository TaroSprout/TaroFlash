import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

import { upgradeDatabase } from '@/platform/database/upgrade'
import { createDeviceEngine } from '@/sync/engine'
import { PULL_PAGE_LIMIT } from '@/sync/pull'
import { readCursor } from '@/sync/pulled-page'
import { changeUpgrades } from '@/sync/upgrades'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { firstArgs } from '@tests/helpers/spies.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'
import {
  changed,
  noteTables,
  notes as notesTable,
  removed,
  tags as tagsTable
} from '@tests/helpers/note-tables.js'
import { namesOf } from '@tests/helpers/table-names.js'

let db
let engine
let sync
let current
let touched

const sendMock = vi.fn()
const pullMock = vi.fn()

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.exec(
    'insert into notes (id, body) values (?, ?) on conflict(id) do update set body = excluded.body',
    [args.id, args.body]
  )
  return changed(notesTable)
})

const editNote = passThroughWrite('edit_note', 2, async (tx, args) => {
  await tx.exec('update notes set body = ? where id = ?', [args.body, args.id])
  return changed(notesTable)
})

const tagNote = passThroughWrite('tag_note', 1, async (tx, args) => {
  await tx.exec('insert into tags (note_id) values (?)', [args.id])
  return changed(tagsTable)
})

const removeNote = passThroughWrite('remove_note', 1, async (tx, args) => {
  await tx.exec('delete from notes where id = ?', [args.id])
  return removed(notesTable)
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

async function cursor(member_id = 'member-a') {
  const rows = await db.query('select last_seq from sync_cursors where member_id = ?', [member_id])
  return rows[0]?.last_seq
}

async function recordEdit(id, body, member_id = 'member-a') {
  const { change_id } = await engine.writes.editNote(member_id, { id, body })
  return change_id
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

function announced() {
  const tables = firstArgs(touched).flat()

  return namesOf(tables)
}

beforeEach(async () => {
  seq = 0
  pullMock.mockReset()
  pullMock.mockResolvedValue(page([]))
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades())
  await db.exec('create table notes (id text primary key, body text)')
  await db.exec('create table tags (note_id text)')
  engine = createDeviceEngine(db, {
    writes: { addNote, editNote, tagNote, removeNote, failing },
    tables: noteTables
  })
  current = null
  sendMock.mockReset()
  sendMock.mockRejectedValue(new Error('offline'))
  touched = vi.fn()
  engine.reads.onTouched(touched)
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
    expect(await readCursor(db, 'member-a')).toBe(1)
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

  test('stops before an unknown write name', async () => {
    await apply([
      entry('add_note', { id: 'n1', body: 'a' }),
      entry('mystery', {}),
      entry('add_note', { id: 'n2', body: 'b' })
    ])

    expect(sync.halts).toHaveBeenCalledOnce()
    expect(announced()).toEqual(['notes'])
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

  test('a blocked first entry applies nothing and announces nothing', async () => {
    await apply([entry('mystery', {}), entry('add_note', { id: 'n1', body: 'a' })])

    expect(sync.halts).toHaveBeenCalledOnce()
    expect(await notes()).toEqual([])
    expect(await cursor()).toBeUndefined()
    expect(touched).not.toHaveBeenCalled()
  })

  test('a failed apply rolls back the whole page', async () => {
    await apply([entry('add_note', { id: 'n1', body: 'a' }), entry('failing', {})])

    expect(await notes()).toEqual([])
    expect(await cursor()).toBeUndefined()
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
    touched.mockClear()

    await apply([older])

    expect(touched).not.toHaveBeenCalled()
    expect(await notes()).toEqual([{ id: 'n1', body: 'new' }])
    expect(await cursor()).toBe(2)
  })

  test('announces applied tables to touched listeners', async () => {
    await apply([entry('add_note', { id: 'n1', body: 'a' }), entry('tag_note', { id: 'n1' })])

    expect(touched).toHaveBeenCalledOnce()
    expect(announced()).toEqual(['notes', 'tags'])
  })

  test('announces a pulled removal with the tables that cascade from it', async () => {
    await apply([entry('remove_note', { id: 'n1' })])

    expect(announced()).toEqual(['notes', 'tags'])
  })
})

describe('pulling a member', () => {
  test('applies a fetched page and stays caught up', async () => {
    queuePages(page([entry('add_note', { id: 'n1', body: 'a' })]))

    await pull()

    expect(sync.halts).not.toHaveBeenCalled()
    expect(announced()).toEqual(['notes'])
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
    expect(announced()).toEqual(['notes'])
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

  test('announces every table touched across pages', async () => {
    queuePages(
      page([entry('add_note', { id: 'n1', body: 'a' })], true),
      page([entry('tag_note', { id: 'n1' })])
    )

    await pull()

    expect(announced()).toEqual(['notes', 'tags'])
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
