import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { pullChangesMock } = vi.hoisted(() => ({ pullChangesMock: vi.fn() }))

vi.mock('@/api/changes', () => ({ pullChanges: pullChangesMock, sendChanges: vi.fn() }))

import { upgradeDatabase } from '@/platform/database/upgrade'
import {
  changeUpgrades,
  createChanges,
  createWriteRegistry,
  defineWrite,
  newChangeId,
  pullMember,
  PULL_PAGE_LIMIT
} from '@/sync'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'

let db
let changes
let registry

const addNote = defineWrite('add_note', 1, async (tx, args) => {
  await tx.exec(
    'insert into notes (id, body) values (?, ?) on conflict(id) do update set body = excluded.body',
    [args.id, args.body]
  )
  return ['notes']
})

const editNote = defineWrite('edit_note', 2, async (tx, args) => {
  await tx.exec('update notes set body = ? where id = ?', [args.body, args.id])
  return ['notes']
})

const tagNote = defineWrite('tag_note', 1, async (tx, args) => {
  await tx.exec('insert into tags (note_id) values (?)', [args.id])
  return ['tags']
})

const failing = defineWrite('failing', 1, async () => {
  throw new Error('apply failed')
})

let seq = 0

function entry(write_name, args, overrides = {}) {
  seq += 1
  return {
    seq,
    change_id: newChangeId(),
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
  for (const next of pages) pullChangesMock.mockResolvedValueOnce(next)
}

async function notes() {
  return db.query('select id, body from notes order by id')
}

async function cursor(member_id = 'member-a') {
  const rows = await db.query('select last_seq from sync_cursors where member_id = ?', [member_id])
  return rows[0]?.last_seq
}

async function recordEdit(id, body, member_id = 'member-a') {
  const change_id = newChangeId()
  await changes.run(editNote, { change_id, member_id, args: { id, body } })
  return change_id
}

const current = () => true

function pull(member_id = 'member-a', onPageApplied = () => {}, still_current = current) {
  return pullMember(db, member_id, { registry, onPageApplied, still_current })
}

beforeEach(async () => {
  seq = 0
  pullChangesMock.mockReset()
  pullChangesMock.mockResolvedValue(page([]))
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  await db.exec('create table notes (id text primary key, body text)')
  await db.exec('create table tags (note_id text)')
  changes = createChanges(db, [addNote, editNote, tagNote, failing])
  registry = createWriteRegistry()
  registry.register([addNote, editNote, tagNote, failing])
})

afterEach(async () => {
  await db.close()
})

describe('pullMember', () => {
  test('applies a page in log order', async () => {
    queuePages(
      page([
        entry('add_note', { id: 'n1', body: 'first' }),
        entry('add_note', { id: 'n1', body: 'second' })
      ])
    )

    const outcome = await pull()

    expect(outcome.status).toBe('caught_up')
    expect(await notes()).toEqual([{ id: 'n1', body: 'second' }])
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

    expect(pullChangesMock.mock.calls).toEqual([
      [0, PULL_PAGE_LIMIT],
      [2, PULL_PAGE_LIMIT]
    ])
    expect(await notes()).toHaveLength(3)
  })

  test('advances the cursor per page and starts the next pull from it', async () => {
    queuePages(page([entry('add_note', { id: 'n1', body: 'a' })]))
    await pull()

    expect(await cursor()).toBe(1)

    queuePages(page([entry('add_note', { id: 'n2', body: 'b' })]))
    await pull()

    expect(await cursor()).toBe(2)
    expect(pullChangesMock.mock.calls[1]).toEqual([1, PULL_PAGE_LIMIT])
  })

  test('replays unsent changes on top of the page', async () => {
    await changes.run(addNote, {
      change_id: newChangeId(),
      member_id: 'member-a',
      args: { id: 'n1', body: 'local' }
    })
    const before = await unsentIds(changes)
    queuePages(page([entry('add_note', { id: 'n1', body: 'server' })]))

    await pull()

    expect(await notes()).toEqual([{ id: 'n1', body: 'local' }])
    expect(await unsentIds(changes)).toEqual(before)
  })

  test('replay keeps log order', async () => {
    queuePages(page([entry('add_note', { id: 'n1', body: 'server' })]))
    await recordEdit('n1', 'earlier')
    await recordEdit('n1', 'later')

    await pull()

    expect(await notes()).toEqual([{ id: 'n1', body: 'later' }])
  })

  test('drops an unsent change the page already holds and does not replay it', async () => {
    const sent = await recordEdit('n1', 'local')
    queuePages(
      page([
        entry('add_note', { id: 'n1', body: 'server' }),
        entry('edit_note', { id: 'n1', body: 'local' }, { change_id: sent }),
        entry('edit_note', { id: 'n1', body: 'newer' })
      ])
    )

    await pull()

    expect(await unsentIds(changes)).toEqual([])
    expect(await notes()).toEqual([{ id: 'n1', body: 'newer' }])
  })

  test('stops before an unknown write name', async () => {
    queuePages(
      page(
        [
          entry('add_note', { id: 'n1', body: 'a' }),
          entry('mystery', {}),
          entry('add_note', { id: 'n2', body: 'b' })
        ],
        true
      )
    )

    const outcome = await pull()

    expect(outcome.status).toBe('needs_update')
    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
    expect(pullChangesMock).toHaveBeenCalledTimes(1)
  })

  test('stops before a newer format', async () => {
    queuePages(
      page(
        [
          entry('add_note', { id: 'n1', body: 'a' }),
          entry('edit_note', { id: 'n1', body: 'b' }, { format: 3 })
        ],
        true
      )
    )

    const outcome = await pull()

    expect(outcome.status).toBe('needs_update')
    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
    expect(pullChangesMock).toHaveBeenCalledTimes(1)
  })

  test('applies an older format as-is', async () => {
    queuePages(
      page([
        entry('add_note', { id: 'n1', body: 'a' }),
        entry('edit_note', { id: 'n1', body: 'b' }, { format: 1 })
      ])
    )

    const outcome = await pull()

    expect(outcome.status).toBe('caught_up')
    expect(await notes()).toEqual([{ id: 'n1', body: 'b' }])
  })

  test('a blocked first entry applies nothing', async () => {
    const onPageApplied = vi.fn()
    queuePages(page([entry('mystery', {}), entry('add_note', { id: 'n1', body: 'a' })]))

    const outcome = await pull('member-a', onPageApplied)

    expect(outcome).toEqual({ status: 'needs_update', tables: [] })
    expect(await notes()).toEqual([])
    expect(await cursor()).toBeUndefined()
    expect(onPageApplied).not.toHaveBeenCalled()
  })

  test('a failed apply rolls back its page and keeps earlier pages', async () => {
    queuePages(
      page([entry('add_note', { id: 'n1', body: 'a' })], true),
      page([entry('add_note', { id: 'n2', body: 'b' }), entry('failing', {})])
    )

    await expect(pull()).rejects.toThrow('apply failed')

    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })

  test("leaves another member's cursor and unsent log alone", async () => {
    const theirs = await recordEdit('n9', 'theirs', 'member-b')
    queuePages(page([entry('add_note', { id: 'n1', body: 'a' }, { change_id: theirs })]))

    await pull('member-a')

    expect(await cursor('member-b')).toBeUndefined()
    expect(await unsentIds(changes, 'member-b')).toEqual([theirs])
  })

  test('re-pulling the same entries gives the same rows', async () => {
    const entries = [
      entry('add_note', { id: 'n1', body: 'a' }),
      entry('add_note', { id: 'n2', body: 'b' })
    ]
    queuePages(page(entries))
    await pull()
    const first = await notes()

    await db.exec('delete from sync_cursors')
    queuePages(page(entries))
    await pull()

    expect(await notes()).toEqual(first)
  })

  test('reports the tables it touched', async () => {
    const onPageApplied = vi.fn()
    queuePages(
      page([entry('add_note', { id: 'n1', body: 'a' })], true),
      page([entry('tag_note', { id: 'n1' })])
    )

    const outcome = await pull('member-a', onPageApplied)

    expect(outcome.tables.sort()).toEqual(['notes', 'tags'])
    expect(onPageApplied.mock.calls).toEqual([[['notes']], [['tags']]])
  })

  test('announces pulled tables to touched listeners', async () => {
    const listener = vi.fn()
    changes.onTouched(listener)
    queuePages(page([entry('add_note', { id: 'n1', body: 'a' })]))

    const outcome = await changes.pull('member-a', current)

    expect(outcome.tables).toEqual(['notes'])
    await vi.waitFor(() => expect(listener).toHaveBeenCalledWith(['notes']))
  })

  test('skips a stale page that lands after a newer pull', async () => {
    let releaseOlder
    const older = entry('add_note', { id: 'n1', body: 'old' })
    const newer = entry('add_note', { id: 'n1', body: 'new' })
    pullChangesMock.mockImplementationOnce(
      () => new Promise((resolve) => (releaseOlder = () => resolve(page([older]))))
    )
    pullChangesMock.mockImplementationOnce(async () => page([older, newer]))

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
    const outcome = await pull(
      'member-a',
      () => {},
      () => false
    )

    expect(outcome).toEqual({ status: 'member_changed', tables: [] })
    expect(pullChangesMock).not.toHaveBeenCalled()
  })

  test('stops without applying a page fetched after the member changed', async () => {
    let member_is_current = true
    pullChangesMock.mockImplementationOnce(async () =>
      page([entry('add_note', { id: 'n1', body: 'a' })], true)
    )
    pullChangesMock.mockImplementationOnce(async () => {
      member_is_current = false
      return page([entry('add_note', { id: 'n2', body: 'theirs' })])
    })

    const outcome = await pull(
      'member-a',
      () => {},
      () => member_is_current
    )

    expect(outcome).toEqual({ status: 'member_changed', tables: ['notes'] })
    expect(await notes()).toEqual([{ id: 'n1', body: 'a' }])
    expect(await cursor()).toBe(1)
  })
})
