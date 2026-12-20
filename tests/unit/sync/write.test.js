import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { count as countOf, eq } from 'drizzle-orm'
import { integer, sqliteTable } from 'drizzle-orm/sqlite-core'
import { driverError } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { defineWrite } from '@/sync'
import { changeUpgrades } from '@/sync/upgrades'
import { runWrite } from '@/sync/write'
import { changeRecorder, NO_TABLE_CHANGES } from '@/sync/table-changes'
import { readUnsent } from '@/sync/unsent'
import { noteTables, notes, tags } from '@tests/helpers/note-tables.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'

let db

const strays = sqliteTable('strays', { id: integer('id') })

const recorder = changeRecorder(noteTables)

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
  return runWrite({ db, recorder }, write, { member_id, input })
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
})

afterEach(async () => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  await db.close()
})

describe('running a write', () => {
  test('a successful write leaves its rows and one unsent entry', async () => {
    const result = await run(addNote, { body: 'hello' })

    expect(await count('notes')).toBe(1)
    expect(await readUnsent(db, 'member-a')).toEqual([
      {
        change_id: result.change_id,
        member_id: 'member-a',
        write_name: 'add_note',
        format: 1,
        args: { body: 'hello' }
      }
    ])
  })

  test('a write reports the tables its apply changed', async () => {
    const result = await run(addNoteAndTag, { body: 'note', label: 'tag' })

    expect(result).toEqual({
      change_id: result.change_id,
      changes: { changed: [notes, tags], removed: [] },
      logged: true
    })
  })

  test('a delete reports its table as removed', async () => {
    await run(addNote, { body: 'doomed' })

    const result = await run(removeNotes, null)

    expect(result.changes).toEqual({ changed: [], removed: [notes] })
  })

  test('a statement that touches no row reports nothing and is still logged', async () => {
    const result = await run(editMissing, null)

    expect(result.changes).toEqual(NO_TABLE_CHANGES)
    expect(await count('unsent_changes')).toBe(1)
  })

  test('a write made while building is reported too', async () => {
    const result = await run(addInBuild, { label: 'built' })

    expect(result.changes).toEqual({ changed: [tags], removed: [] })
  })

  test('a write hands back the response it declares, worked out from its built args', async () => {
    const answerNote = defineWrite({
      name: 'answer_note',
      format: 1,
      build: (ctx, input) => ({ body: `${input.body}!` }),
      apply: addNote.apply,
      respond: (args) => ({ stored: args.body })
    })

    const result = await run(answerNote, { body: 'hello' })

    expect(result.response).toEqual({ stored: 'hello!' })
  })

  test('a write that touches no tables is still logged', async () => {
    const result = await run(touchNothing, null)

    expect(result.logged).toBe(true)
    expect(await count('unsent_changes')).toBe(1)
  })

  test('a write with null args logs and reads back null', async () => {
    await run(touchNothing, null)

    const [entry] = await readUnsent(db, 'member-a')
    expect(entry.args).toBeNull()

    const [row] = await db.query('select args from unsent_changes')
    expect(row.args).toBe('null')
  })

  test('each run mints its own change id', async () => {
    const first = await run(addNote, { body: 'one' })
    const second = await run(addNote, { body: 'two' })

    expect(first.change_id).not.toBe(second.change_id)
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
    expect(await readUnsent(db, 'member-b')).toHaveLength(1)
  })
})

describe('building args', () => {
  test('the builder reads inside the transaction and its args are logged as built', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-03-01T10:00:00.000Z'))

    await run(countingBuild, { body: 'note' })
    await run(countingBuild, { body: 'note' })

    const logged = await readUnsent(db, 'member-a')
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
  test('a failed apply leaves neither rows nor an entry and rethrows', async () => {
    await expect(run(failingWrite, { body: 'lost' })).rejects.toBe(write_error)

    expect(await count('notes')).toBe(0)
    expect(await count('unsent_changes')).toBe(0)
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

describe('a change id already in the unsent log', () => {
  test('is skipped without applying or logging again', async () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('same-id')

    await run(addNote, { body: 'once' })
    const repeat = await run(addNote, { body: 'once' })

    expect(repeat).toEqual({ change_id: 'same-id', changes: NO_TABLE_CHANGES, logged: false })
    expect(await count('notes')).toBe(1)
    expect(await count('unsent_changes')).toBe(1)
  })
})
