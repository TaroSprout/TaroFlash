import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { sql } from 'drizzle-orm'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { createDeviceEngine } from '@/sync/engine'
import { changeUpgrades } from '@/sync/upgrades'
import { readPragma } from '@tests/helpers/pragma.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { notes } from '@tests/helpers/note-tables.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { pluck } from '@tests/helpers/pluck.js'
import {
  lastUnsentId,
  memberLog,
  pendingEntries,
  seedUnsent,
  unsentEntries
} from '@tests/helpers/unsent-changes.js'

let db
let engine

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.run(sql`insert into notes (body) values (${args.body})`)
})

const replayNothing = passThroughWrite('add_note', 1, async () => {})

async function openChanges(path) {
  const database = openNodeDatabase(path)
  await upgradeDatabase(database, changeUpgrades())
  await database.exec('create table if not exists notes (body text)')
  return database
}

async function record(body, member_id = 'member-a') {
  await engine.writes.addNote(member_id, { body })
  return lastUnsentId(db, member_id)
}

function bodiesOf(entries) {
  const args = pluck(entries, 'args')
  return pluck(args, 'body')
}

async function unsentBodies(member_id = 'member-a') {
  const entries = await unsentEntries(db, member_id)
  return bodiesOf(entries)
}

async function pendingBodies(member_id = 'member-a') {
  const entries = await pendingEntries(db, member_id)
  return bodiesOf(entries)
}

async function markSent(database, change_ids) {
  const log = await memberLog(database)
  await log.markSent(change_ids)
}

async function settlePulled(member_id, pulled_ids) {
  const log = await memberLog(db, { tables: [notes], writes: [replayNothing] })
  const entries = pulled_ids.map((change_id, index) =>
    pulledEntry({ seq: index + 1, change_id, write_name: 'add_note', args: {} })
  )

  await log.applyPage(member_id, entries)
}

beforeEach(async () => {
  db = await openChanges()
  engine = await createDeviceEngine(db, { writes: { addNote }, tables: [notes] })
})

afterEach(async () => {
  await db.close()
})

describe('schema', () => {
  test('a new database gets the unsent log at the latest version', async () => {
    const tables = await db.query("select name from sqlite_master where type = 'table'")

    expect(tables.map((row) => row.name)).toContain('unsent_changes')
    expect(await readPragma(db, 'user_version')).toBe(changeUpgrades().length)
  })
})

describe('reading', () => {
  test('a member reads only their own entries, in the order made', async () => {
    await record('a1', 'member-a')
    await record('b1', 'member-b')
    await record('a2', 'member-a')

    expect(await unsentBodies('member-a')).toEqual(['a1', 'a2'])
    expect(await unsentBodies('member-b')).toEqual(['b1'])
  })

  test('order holds across removals', async () => {
    const first = await record('first')
    await record('second')
    await settlePulled('member-a', [first])
    await record('third')

    expect(await unsentBodies()).toEqual(['second', 'third'])
  })
})

describe('marking sent', () => {
  test('marked entries leave the unsent read but stay pending in order', async () => {
    const first = await record('first')
    await record('second')
    const third = await record('third')

    await markSent(db, [first, third])

    expect(await unsentBodies()).toEqual(['second'])
    expect(await pendingBodies()).toEqual(['first', 'second', 'third'])
  })

  test('an empty list marks nothing', async () => {
    await record('kept')

    await markSent(db, [])

    expect(await unsentBodies()).toEqual(['kept'])
  })
})

describe('settling pulled entries', () => {
  test("removes exactly the named entries of that member's", async () => {
    const first = await record('first')
    const second = await record('second')
    await record('third')

    await settlePulled('member-a', [first, second])

    expect(await pendingBodies()).toEqual(['third'])
  })

  test("leaves another member's entries alone", async () => {
    const first = await record('first')

    await settlePulled('member-b', [first])

    expect(await pendingBodies()).toEqual(['first'])
  })

  test('a page holding only an unknown change settles nothing', async () => {
    await record('kept')

    await settlePulled('member-a', ['unknown'])

    expect(await pendingBodies()).toEqual(['kept'])
  })
})

describe('persistence', () => {
  let dir

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'unsent-changes-'))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  test('entries survive closing and reopening the database', async () => {
    const path = join(dir, 'device.db')
    const file_db = await openChanges(path)
    const file_engine = await createDeviceEngine(file_db, { writes: { addNote }, tables: [notes] })
    await file_engine.writes.addNote('member-a', { body: 'kept' })
    const made = await lastUnsentId(file_db)
    await file_db.close()

    const reopened = await openChanges(path)
    const entries = await unsentEntries(reopened)
    await reopened.close()

    expect(entries.map((entry) => entry.change_id)).toEqual([made])
  })

  test('a change marked sent is still pending, and still not unsent, after reopening', async () => {
    const path = join(dir, 'device.db')
    const file_db = await openChanges(path)
    const file_engine = await createDeviceEngine(file_db, { writes: { addNote }, tables: [notes] })
    await file_engine.writes.addNote('member-a', { body: 'sent' })
    const made = await lastUnsentId(file_db)
    await markSent(file_db, [made])
    await file_db.close()

    const reopened = await openChanges(path)
    const unsent = await unsentEntries(reopened)
    const pending = await pendingEntries(reopened)
    await reopened.close()

    expect(unsent).toEqual([])
    expect(pluck(pending, 'change_id')).toEqual([made])
  })

  test('a change stored before the sent flag existed upgrades as not sent', async () => {
    const path = join(dir, 'device.db')
    const old_db = openNodeDatabase(path)
    await upgradeDatabase(old_db, changeUpgrades().slice(0, 6))
    const made = await seedUnsent(old_db, 'member-a', { write_name: 'add_note', args: {} })
    await old_db.close()

    const upgraded = await openChanges(path)
    const unsent = await unsentEntries(upgraded)
    await upgraded.close()

    expect(pluck(unsent, 'change_id')).toEqual([made])
  })
})
