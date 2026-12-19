import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createDeviceEngine, pullMember, PULL_PAGE_LIMIT } from '@/sync'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'

let db
let engine
let changes

const pullMock = vi.fn()

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.exec(
    'insert into notes (id, body) values (?, ?) on conflict(id) do update set body = excluded.body',
    [args.id, args.body]
  )
  return ['notes']
})

const editNote = passThroughWrite('edit_note', 2, async (tx, args) => {
  await tx.exec('update notes set body = ? where id = ?', [args.body, args.id])
  return ['notes']
})

const tagNote = passThroughWrite('tag_note', 1, async (tx, args) => {
  await tx.exec('insert into tags (note_id) values (?)', [args.id])
  return ['tags']
})

const failing = passThroughWrite('failing', 1, async () => {
  throw new Error('apply failed')
})

let seq = 0

function entry(write_name, args, overrides = {}) {
  seq += 1
  return {
    seq,
    change_id: crypto.randomUUID(),
    write_name,
    format: 1,
    args,
    recorded_at: '2026-12-19T00:00:00Z',
    ...overrides
  }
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

const current = () => true

function pull(member_id = 'member-a', still_current = current) {
  return pullMember(changes, pullMock)(member_id, still_current)
}

function apply(entries, member_id = 'member-a') {
  return changes.applyPulledPage(member_id, entries)
}

beforeEach(async () => {
  seq = 0
  pullMock.mockReset()
  pullMock.mockResolvedValue(page([]))
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  await db.exec('create table notes (id text primary key, body text)')
  await db.exec('create table tags (note_id text)')
  engine = createDeviceEngine(db, { addNote, editNote, tagNote, failing })
  changes = engine.sync
})

afterEach(async () => {
  await db.close()
})

describe('applyPulledPage', () => {
  test('applies entries in log order', async () => {
    const applied = await apply([
      entry('add_note', { id: 'n1', body: 'first' }),
      entry('add_note', { id: 'n1', body: 'second' })
    ])

    expect(applied).toEqual({ tables: ['notes'], blocked: false })
    expect(await notes()).toEqual([{ id: 'n1', body: 'second' }])
  })

  test('advances the cursor to the last applied seq', async () => {
    await apply([entry('add_note', { id: 'n1', body: 'a' })])

    expect(await cursor()).toBe(1)
    expect(await changes.readCursor('member-a')).toBe(1)
  })

  test('replays unsent changes on top of the page', async () => {
    await engine.writes.addNote('member-a', { id: 'n1', body: 'local' })
    const before = await unsentIds(changes)

    await apply([entry('add_note', { id: 'n1', body: 'server' })])

    expect(await notes()).toEqual([{ id: 'n1', body: 'local' }])
    expect(await unsentIds(changes)).toEqual(before)
  })

  test('replay keeps log order', async () => {
    const pulled = entry('add_note', { id: 'n1', body: 'server' })
    await recordEdit('n1', 'earlier')
    await recordEdit('n1', 'later')

    await apply([pulled])

    expect(await notes()).toEqual([{ id: 'n1', body: 'later' }])
  })

  test('drops an unsent change the page already holds and does not replay it', async () => {
    const sent = await recordEdit('n1', 'local')

    await apply([
      entry('add_note', { id: 'n1', body: 'server' }),
      entry('edit_note', { id: 'n1', body: 'local' }, { change_id: sent }),
      entry('edit_note', { id: 'n1', body: 'newer' })
    ])

    expect(await unsentIds(changes)).toEqual([])
    expect(await notes()).toEqual([{ id: 'n1', body: 'newer' }])
  })

  test('stops before an unknown write name', async () => {
    const applied = await apply([
      entry('add_note', { id: 'n1', body: 'a' }),
      entry('mystery', {}),
      entry('add_note', { id: 'n2', body: 'b' })
    ])

    expect(applied).toEqual({ tables: ['notes'], blocked: true })
    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })

  test('stops before a newer format', async () => {
    const applied = await apply([
      entry('add_note', { id: 'n1', body: 'a' }),
      entry('edit_note', { id: 'n1', body: 'b' }, { format: 3 })
    ])

    expect(applied.blocked).toBe(true)
    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })

  test('applies an older format as-is', async () => {
    const applied = await apply([
      entry('add_note', { id: 'n1', body: 'a' }),
      entry('edit_note', { id: 'n1', body: 'b' }, { format: 1 })
    ])

    expect(applied.blocked).toBe(false)
    expect(await notes()).toEqual([{ id: 'n1', body: 'b' }])
  })

  test('a blocked first entry applies nothing and announces nothing', async () => {
    const listener = vi.fn()
    engine.reads.onTouched(listener)

    const applied = await apply([entry('mystery', {}), entry('add_note', { id: 'n1', body: 'a' })])

    expect(applied).toEqual({ tables: [], blocked: true })
    expect(await notes()).toEqual([])
    expect(await cursor()).toBeUndefined()
    expect(listener).not.toHaveBeenCalled()
  })

  test('a failed apply rolls back the whole page', async () => {
    await expect(
      apply([entry('add_note', { id: 'n1', body: 'a' }), entry('failing', {})])
    ).rejects.toThrow('apply failed')

    expect(await notes()).toEqual([])
    expect(await cursor()).toBeUndefined()
  })

  test("leaves another member's cursor and unsent log alone", async () => {
    const theirs = await recordEdit('n9', 'theirs', 'member-b')

    await apply([entry('add_note', { id: 'n1', body: 'a' }, { change_id: theirs })])

    expect(await cursor('member-b')).toBeUndefined()
    expect(await unsentIds(changes, 'member-b')).toEqual([theirs])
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

    const applied = await apply([older])

    expect(applied).toEqual({ tables: [], blocked: false })
    expect(await notes()).toEqual([{ id: 'n1', body: 'new' }])
    expect(await cursor()).toBe(2)
  })

  test('announces applied tables to touched listeners', async () => {
    const listener = vi.fn()
    engine.reads.onTouched(listener)

    await apply([entry('add_note', { id: 'n1', body: 'a' }), entry('tag_note', { id: 'n1' })])

    await vi.waitFor(() => expect(listener).toHaveBeenCalledWith(['notes', 'tags']))
  })
})

describe('pullMember', () => {
  test('applies a fetched page and reports caught up', async () => {
    queuePages(page([entry('add_note', { id: 'n1', body: 'a' })]))

    const outcome = await pull()

    expect(outcome).toEqual({ status: 'caught_up', tables: ['notes'] })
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

  test('a blocked page stops with needs_update and fetches no more', async () => {
    queuePages(
      page([entry('add_note', { id: 'n1', body: 'a' }), entry('mystery', {})], true),
      page([entry('add_note', { id: 'n2', body: 'b' })])
    )

    const outcome = await pull()

    expect(outcome).toEqual({ status: 'needs_update', tables: ['notes'] })
    expect(pullMock).toHaveBeenCalledTimes(1)
  })

  test('a failed page keeps earlier pages', async () => {
    queuePages(
      page([entry('add_note', { id: 'n1', body: 'a' })], true),
      page([entry('add_note', { id: 'n2', body: 'b' }), entry('failing', {})])
    )

    await expect(pull()).rejects.toThrow('apply failed')

    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })

  test('reports every table touched across pages', async () => {
    queuePages(
      page([entry('add_note', { id: 'n1', body: 'a' })], true),
      page([entry('tag_note', { id: 'n1' })])
    )

    const outcome = await pull()

    expect(outcome.tables.sort()).toEqual(['notes', 'tags'])
  })

  test('skips a stale page that lands after a newer pull', async () => {
    let releaseOlder
    const older = entry('add_note', { id: 'n1', body: 'old' })
    const newer = entry('add_note', { id: 'n1', body: 'new' })
    pullMock.mockImplementationOnce(
      () => new Promise((resolve) => (releaseOlder = () => resolve(page([older]))))
    )
    pullMock.mockImplementationOnce(async () => page([older, newer]))

    const older_pull = pull()
    await vi.waitFor(() => expect(releaseOlder).toBeDefined())
    await pull()
    releaseOlder()
    const outcome = await older_pull

    expect(outcome).toEqual({ status: 'caught_up', tables: [] })
    expect(await notes()).toEqual([{ id: 'n1', body: 'new' }])
    expect(await cursor()).toBe(2)
  })

  test('fetches nothing once the member is no longer current', async () => {
    const outcome = await pull('member-a', () => false)

    expect(outcome).toEqual({ status: 'member_changed', tables: [] })
    expect(pullMock).not.toHaveBeenCalled()
  })

  test('stops without applying a page fetched after the member changed', async () => {
    let member_is_current = true
    pullMock.mockImplementationOnce(async () =>
      page([entry('add_note', { id: 'n1', body: 'a' })], true)
    )
    pullMock.mockImplementationOnce(async () => {
      member_is_current = false
      return page([entry('add_note', { id: 'n2', body: 'theirs' })])
    })

    const outcome = await pull('member-a', () => member_is_current)

    expect(outcome).toEqual({ status: 'member_changed', tables: ['notes'] })
    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })
})
