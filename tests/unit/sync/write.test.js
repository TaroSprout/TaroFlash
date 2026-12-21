import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { count as countOf, eq } from 'drizzle-orm'
import { integer, sqliteTable } from 'drizzle-orm/sqlite-core'
import { driverError } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { defineWrite } from '@/sync'
import { createChangeTransactions } from '@/sync/change-transaction'
import { changeUpgrades } from '@/sync/upgrades'
import { runWrite } from '@/sync/write'
import { noteTables, notes, tags } from '@tests/helpers/note-tables.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { pluck } from '@tests/helpers/pluck.js'
import { heardTables } from '@tests/helpers/table-names.js'
import { pendingLog } from '@tests/helpers/unsent-changes.js'

let db
let log
let transactions
let heard

const strays = sqliteTable('strays', { id: integer('id') })

const passArgs = (ctx, input) => input

const addNote = defineWrite({
  name: 'add_note',
  format: 1,
  build: passArgs,
  apply: async (tx, args) => {
    await tx.insert(notes).values({ body: args.body }).catch(driverError)
  }
})

const addNoteAndTag = defineWrite({
  name: 'add_note_and_tag',
  format: 1,
  build: passArgs,
  apply: async (tx, args) => {
    await tx.insert(notes).values({ body: args.body }).catch(driverError)
    await tx.insert(tags).values({ label: args.label }).catch(driverError)
  }
})

const touchNothing = defineWrite({
  name: 'touch_nothing',
  format: 1,
  build: passArgs,
  apply: async () => {}
})

const editMissing = defineWrite({
  name: 'edit_missing',
  format: 1,
  build: passArgs,
  apply: async (tx) => {
    await tx.update(notes).set({ body: 'gone' }).where(eq(notes.id, 99)).catch(driverError)
  }
})

const removeNotes = defineWrite({
  name: 'remove_notes',
  format: 1,
  build: passArgs,
  apply: async (tx) => {
    await tx.delete(notes).catch(driverError)
  }
})

const addStray = defineWrite({
  name: 'add_stray',
  format: 1,
  build: passArgs,
  apply: async (tx, args) => {
    await tx.insert(notes).values({ body: args.body }).catch(driverError)
    await tx.insert(strays).values({ id: 1 }).catch(driverError)
  }
})

const addInBuild = defineWrite({
  name: 'add_in_build',
  format: 1,
  build: async ({ tx }, input) => {
    await tx.insert(tags).values({ label: input.label }).catch(driverError)
    return input
  },
  apply: async () => {}
})

const write_error = new Error('apply failed')

const failingWrite = defineWrite({
  name: 'failing',
  format: 1,
  build: passArgs,
  apply: async (tx, args) => {
    await tx.insert(notes).values({ body: args.body }).catch(driverError)
    throw write_error
  }
})

const build_error = new Error('build failed')

const failingBuild = defineWrite({
  name: 'failing_build',
  format: 1,
  build: async ({ tx }, input) => {
    await tx.insert(notes).values({ body: input.body }).catch(driverError)
    throw build_error
  },
  apply: addNote.apply
})

const countingBuild = defineWrite({
  name: 'counting_build',
  format: 1,
  build: async ({ tx, now }, input) => {
    const [row] = await tx.select({ total: countOf() }).from(notes).catch(driverError)
    return { body: `${input.body} #${row.total + 1}`, at: now.toISOString() }
  },
  apply: addNote.apply
})

const clashingWrite = defineWrite({
  name: 'clashing',
  format: 1,
  build: passArgs,
  apply: async (tx, args) => {
    await tx.insert(notes).values({ body: args.body }).catch(driverError)
  }
})

function run(write, input, member_id = 'member-a') {
  return runWrite({ transactions, log }, write, { member_id, input })
}

async function count(table) {
  const [row] = await db.query(`select count(*) as total from ${table}`)
  return row.total
}

beforeEach(async () => {
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades())
  await db.exec('create table notes (id integer primary key, body text)')
  await db.exec(
    'create table tags (note_id integer references notes(id) on delete cascade, label text)'
  )
  await db.exec('create table strays (id integer)')
  log = await pendingLog(db, { tables: noteTables })
  transactions = createChangeTransactions(db, noteTables)
  heard = heardTables(transactions)
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  await db.close()
})

describe('running a write', () => {
  test('a successful write leaves its rows and one unsent entry', async () => {
    await run(addNote, { body: 'hello' })

    expect(await count('notes')).toBe(1)
    expect(await log.unsent('member-a')).toEqual([
      {
        change_id: expect.any(String),
        member_id: 'member-a',
        write_name: 'add_note',
        format: 1,
        args: { body: 'hello' }
      }
    ])
  })

  test('a write reports the tables its apply changed', async () => {
    await run(addNoteAndTag, { body: 'note', label: 'tag' })

    expect(heard).toEqual([['notes', 'tags']])
  })

  test('a delete reports its table as removed, along with the tables that cascade from it', async () => {
    await run(addNote, { body: 'doomed' })

    await run(removeNotes, null)

    expect(heard).toEqual([['notes'], ['notes', 'tags']])
  })

  test('a statement that touches no row reports nothing and is still logged', async () => {
    await run(editMissing, null)
    await flushPromises()

    expect(heard).toEqual([])
    expect(await count('unsent_changes')).toBe(1)
  })

  test('a write made while building is reported too', async () => {
    await run(addInBuild, { label: 'built' })

    expect(heard).toEqual([['tags']])
  })

  test('a write hands back the response it declares, worked out from its built args', async () => {
    const answerNote = defineWrite({
      name: 'answer_note',
      format: 1,
      build: (ctx, input) => ({ body: `${input.body}!` }),
      apply: addNote.apply,
      respond: (args) => ({ stored: args.body })
    })

    const response = await run(answerNote, { body: 'hello' })

    expect(response).toEqual({ stored: 'hello!' })
  })

  test('a write that touches no tables is still logged', async () => {
    await run(touchNothing, null)
    await flushPromises()

    expect(heard).toEqual([])
    expect(await count('unsent_changes')).toBe(1)
  })

  test('a write with null args logs and reads back null', async () => {
    await run(touchNothing, null)

    const [entry] = await log.unsent('member-a')
    expect(entry.args).toBeNull()

    const [row] = await db.query('select args from unsent_changes')
    expect(row.args).toBe('null')
  })

  test('each run mints its own change id', async () => {
    await run(addNote, { body: 'one' })
    await run(addNote, { body: 'two' })

    const change_ids = pluck(await log.unsent('member-a'), 'change_id')
    expect(change_ids).toHaveLength(2)
    expect(change_ids[0]).not.toBe(change_ids[1])
  })

  test('the write applies and logs under the member it was run for', async () => {
    const seen = []
    const recordMember = defineWrite({
      name: 'record_member',
      format: 1,
      build: ({ member_id }) => ({ built_for: member_id }),
      apply: async (tx, args, member_id) => {
        seen.push([args.built_for, member_id])
      }
    })

    await run(recordMember, null, 'member-b')

    expect(seen).toEqual([['member-b', 'member-b']])
    expect(await log.unsent('member-b')).toHaveLength(1)
  })
})

describe('building args', () => {
  test('the builder reads inside the transaction and its args are logged as built', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-03-01T10:00:00.000Z'))

    await run(countingBuild, { body: 'note' })
    await run(countingBuild, { body: 'note' })

    const logged = await log.unsent('member-a')
    expect(logged.map((entry) => entry.args)).toEqual([
      { body: 'note #1', at: '2026-03-01T10:00:00.000Z' },
      { body: 'note #2', at: '2026-03-01T10:00:00.000Z' }
    ])
  })

  test('two runs fired together each build against the other one’s rows', async () => {
    await Promise.all([run(countingBuild, { body: 'note' }), run(countingBuild, { body: 'note' })])

    const rows = await db.query('select body from notes order by rowid')
    expect(rows.map((row) => row.body)).toEqual(['note #1', 'note #2'])
  })

  test('a throwing builder leaves no row, no entry and rethrows', async () => {
    await expect(run(failingBuild, { body: 'lost' })).rejects.toBe(build_error)

    expect(await count('notes')).toBe(0)
    expect(await count('unsent_changes')).toBe(0)
  })
})

describe('failures', () => {
  test('a failed apply leaves neither rows nor an entry, reports nothing and rethrows', async () => {
    await expect(run(failingWrite, { body: 'lost' })).rejects.toBe(write_error)

    expect(await count('notes')).toBe(0)
    expect(await count('unsent_changes')).toBe(0)

    await run(addInBuild, { label: 'next' })
    await vi.waitFor(() => expect(heard).toContainEqual(['tags']))
    expect(heard).toEqual([['tags']])
  })

  test('a failed log append undoes the applied rows and rethrows', async () => {
    await db.exec(
      "create trigger refuse_clashing before insert on unsent_changes when new.write_name = 'clashing' begin select raise(abort, 'append refused'); end"
    )

    await expect(run(clashingWrite, { body: 'unlogged' })).rejects.toThrow('append refused')

    expect(await count('notes')).toBe(0)
    expect(await count('unsent_changes')).toBe(0)
  })

  test('a write to a table the engine was not given leaves no rows, no entry and throws', async () => {
    await expect(run(addStray, { body: 'stray' })).rejects.toThrow(
      'a write touched strays, which the engine was not given'
    )

    expect(await count('notes')).toBe(0)
    expect(await count('strays')).toBe(0)
    expect(await count('unsent_changes')).toBe(0)
  })
})
