import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createDeviceEngine } from '@/sync'
import { readPragma } from '@tests/helpers/pragma.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { pluck } from '@tests/helpers/pluck.js'

let db
let engine
let changes

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  return ['notes']
})

async function openChanges(path) {
  const database = openNodeDatabase(path)
  await upgradeDatabase(database, changeUpgrades())
  await database.exec('create table if not exists notes (body text)')
  return database
}

async function record(body, member_id = 'member-a') {
  const { change_id } = await engine.writes.addNote(member_id, { body })
  return change_id
}

async function unsentBodies(member_id = 'member-a') {
  const args = pluck(await changes.readUnsent(member_id), 'args')
  return pluck(args, 'body')
}

beforeEach(async () => {
  db = await openChanges()
  engine = createDeviceEngine(db, { addNote })
  changes = engine.sync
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
    await changes.removeSent([first])
    await record('third')

    expect(await unsentBodies()).toEqual(['second', 'third'])
  })
})

describe('removing sent entries', () => {
  test('removes exactly the named entries', async () => {
    const first = await record('first')
    const second = await record('second')
    await record('third')

    await changes.removeSent([first, second])

    expect(await unsentBodies()).toEqual(['third'])
  })

  test('an empty list removes nothing', async () => {
    await record('kept')

    await changes.removeSent([])

    expect(await unsentBodies()).toEqual(['kept'])
  })

  test('a cleared batch announces a send once its rows are gone', async () => {
    const first = await record('first')
    let left_at_send
    const listener = vi.fn(async () => {
      left_at_send = await unsentBodies()
    })
    changes.onSent(listener)

    await changes.removeSent([first])
    await vi.waitFor(() => expect(left_at_send).toEqual([]))

    expect(listener).toHaveBeenCalledOnce()
  })

  test('an empty list announces no send', async () => {
    const listener = vi.fn()
    changes.onSent(listener)

    await changes.removeSent([])
    await Promise.resolve()

    expect(listener).not.toHaveBeenCalled()
  })

  test('an unsubscribed listener hears no more sends', async () => {
    const first = await record('first')
    const listener = vi.fn()
    const off = changes.onSent(listener)

    off()
    await changes.removeSent([first])
    await Promise.resolve()

    expect(listener).not.toHaveBeenCalled()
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
    const made = await createDeviceEngine(file_db, { addNote }).writes.addNote('member-a', {
      body: 'kept'
    })
    await file_db.close()

    const reopened = await openChanges(path)
    const entries = await createDeviceEngine(reopened, { addNote }).sync.readUnsent('member-a')
    await reopened.close()

    expect(entries.map((entry) => entry.change_id)).toEqual([made.change_id])
  })
})
