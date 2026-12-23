import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { sql } from 'drizzle-orm'
import { flushPromises } from '@vue/test-utils'

const { loggerErrorMock } = vi.hoisted(() => ({ loggerErrorMock: vi.fn() }))

vi.mock('@/utils/logger', () => ({ default: { error: loggerErrorMock } }))

import { DatabaseBusyError, DatabaseNewerThanAppError } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { DeviceUnavailableError, openDevice } from '@/sync'
import { changeUpgrades } from '@/sync/upgrades'
import { idleSync } from '@tests/helpers/fake-sync.js'
import { noteTables, notes } from '@tests/helpers/note-tables.js'
import { readPragma } from '@tests/helpers/pragma.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { pluck } from '@tests/helpers/pluck.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.run(sql`insert into notes (body) values (${args.body})`)
})

const readBodies = {
  tables: [notes],
  run: async (reader) => {
    const rows = await reader.query('select body from notes')
    return pluck(rows, 'body')
  }
}

const CALL = { member_id: 'member-a', args: [] }

const BLOCKED = [
  ['busy', new DatabaseBusyError('locked')],
  ['newer', new DatabaseNewerThanAppError(2, 1)],
  ['failed', new Error('boom')]
]

let opened
let handle

function deferredOpen() {
  let resolve
  const promise = new Promise((done) => (resolve = done))
  const open = (name, upgrades) => promise.then(() => openUpgraded(name, upgrades))
  return { open, resolve }
}

async function openUpgraded(_name, upgrades) {
  const db = openNodeDatabase()
  await upgradeDatabase(db, upgrades)
  await db.exec('create table notes (id integer primary key, body text)')
  await db.exec('create table tags (note_id integer, label text)')
  opened = db
  return db
}

function syncProbe() {
  const stop = vi.fn()
  const wake = vi.fn(() => stop)
  const spec = { ...idleSync(), wake: [wake] }
  return { spec, wake, stop }
}

function openWith(open, sync = idleSync()) {
  handle = openDevice({ writes: { addNote }, tables: noteTables, sync: () => sync }, open)
  return handle
}

function reject(error) {
  return () => Promise.reject(error)
}

beforeEach(() => loggerErrorMock.mockReset())

afterEach(async () => {
  handle?.close()
  handle = undefined
  await opened?.close()
  opened = undefined
})

describe('opening', () => {
  test('opens the device database with the unsent-log upgrades', async () => {
    const open = vi.fn(openUpgraded)

    await openWith(open).status.settled

    expect(open).toHaveBeenCalledWith('device', changeUpgrades())
  })

  test('reports opening, then ready once the database opens', async () => {
    const { status } = openWith(openUpgraded)

    expect(status.now()).toBe('opening')
    expect(await status.settled).toBe('ready')
    expect(status.now()).toBe('ready')
  })

  test.each(BLOCKED)('a %s open settles with that status', async (status, error) => {
    const device = openWith(reject(error))

    expect(await device.status.settled).toBe(status)
    expect(device.status.now()).toBe(status)
  })

  test('a database whose journal fails to install is closed and the open fails', async () => {
    const db = openNodeDatabase()
    const close = vi.spyOn(db, 'close')
    await upgradeDatabase(db, changeUpgrades())
    await db.exec('create table notes (id integer primary key, body text)')

    const device = openWith(async () => db)

    expect(await device.status.settled).toBe('failed')
    expect(close).toHaveBeenCalledOnce()
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Device database failed to open',
      expect.any(Error)
    )
  })

  test('a duplicate write name closes the database and the open fails', async () => {
    const db = openNodeDatabase()
    const close = vi.spyOn(db, 'close')
    await upgradeDatabase(db, changeUpgrades())
    const again = passThroughWrite('add_note', 2, addNote.apply)
    const writes = { addNote, again }

    handle = openDevice({ writes, tables: noteTables, sync: idleSync }, async () => db)

    expect(await handle.status.settled).toBe('failed')
    expect(close).toHaveBeenCalledOnce()
    expect(loggerErrorMock).toHaveBeenCalledWith(
      'Device database failed to open',
      expect.objectContaining({ message: 'write add_note is registered twice' })
    )
  })

  test('a failed open is logged', async () => {
    const error = new Error('boom')

    await openWith(reject(error)).status.settled

    expect(loggerErrorMock).toHaveBeenCalledWith('Device database failed to open', error)
  })

  test.each(BLOCKED.slice(0, 2))('a %s open is not logged', async (_status, error) => {
    await openWith(reject(error)).status.settled

    expect(loggerErrorMock).not.toHaveBeenCalled()
  })

  test('the handle never exposes the raw database', () => {
    const device = openWith(openUpgraded)

    expect(Object.keys(device).sort()).toEqual(['batches', 'close', 'reads', 'status', 'writes'])
    expect(Object.keys(device.writes)).toEqual(['addNote'])
    expect(Object.keys(device.batches)).toEqual(['addNote'])
  })

  test('a fresh database ends at the latest version with the unsent log', async () => {
    await openWith(openUpgraded).status.settled
    const tables = await opened.query("select name from sqlite_master where type = 'table'")

    expect(await readPragma(opened, 'user_version')).toBe(changeUpgrades().length)
    expect(tables.map((row) => row.name)).toContain('unsent_changes')
  })
})

describe('writes and reads while the database opens', () => {
  test('a write and a watch made before the open land once it opens', async () => {
    const opening = deferredOpen()
    const device = openWith(opening.open)
    const listener = vi.fn()

    const write = device.writes.addNote('member-a', { body: 'early' })
    device.reads.watch(readBodies, CALL, listener)
    opening.resolve()

    await write
    await flushPromises()

    expect(await unsentIds(opened)).toHaveLength(1)
    expect(listener).toHaveBeenLastCalledWith({ data: ['early'] })
  })

  test('a batch made before the open lands once it opens', async () => {
    const opening = deferredOpen()
    const device = openWith(opening.open)

    const batch = device.batches.addNote('member-a', [{ body: 'first' }, { body: 'second' }])
    opening.resolve()
    await batch

    expect(await readBodies.run(opened)).toEqual(['first', 'second'])
    expect(await unsentIds(opened)).toHaveLength(2)
  })

  test('a watch unsubscribed before the open never attaches or fires', async () => {
    const opening = deferredOpen()
    const device = openWith(opening.open)
    const listener = vi.fn()

    const unsubscribe = device.reads.watch(readBodies, CALL, listener)
    unsubscribe()
    opening.resolve()
    await device.status.settled
    await device.writes.addNote('member-a', { body: 'late' })
    await flushPromises()

    expect(listener).not.toHaveBeenCalled()
  })
})

describe('a database that did not open', () => {
  test.each(BLOCKED)(
    'a write rejects with DeviceUnavailableError for %s',
    async (status, error) => {
      const device = openWith(reject(error))

      const write = device.writes.addNote('member-a', { body: 'lost' })

      await expect(write).rejects.toBeInstanceOf(DeviceUnavailableError)
      await expect(write).rejects.toMatchObject({ status })
    }
  )

  test.each(BLOCKED)(
    'a batch, even an empty one, rejects with DeviceUnavailableError for %s',
    async (status, error) => {
      const device = openWith(reject(error))

      const filled = device.batches.addNote('member-a', [{ body: 'lost' }])
      await expect(filled).rejects.toBeInstanceOf(DeviceUnavailableError)
      await expect(filled).rejects.toMatchObject({ status })

      const empty = device.batches.addNote('member-a', [])
      await expect(empty).rejects.toBeInstanceOf(DeviceUnavailableError)
      await expect(empty).rejects.toMatchObject({ status })
    }
  )

  test.each(BLOCKED)('a watch hears DeviceUnavailableError for %s', async (status, error) => {
    const device = openWith(reject(error))
    const listener = vi.fn()

    device.reads.watch(readBodies, CALL, listener)
    await flushPromises()

    const [[outcome]] = listener.mock.calls
    expect(outcome.error).toBeInstanceOf(DeviceUnavailableError)
    expect(outcome.error.status).toBe(status)
  })
})

describe('sync', () => {
  test('starts once with the given spec after the database opens', async () => {
    const sync = syncProbe()

    await openWith(openUpgraded, sync.spec).status.settled

    expect(sync.wake).toHaveBeenCalledOnce()
  })

  test.each(BLOCKED)('never starts on a %s open', async (_status, error) => {
    const sync = syncProbe()

    await openWith(reject(error), sync.spec).status.settled

    expect(sync.wake).not.toHaveBeenCalled()
  })

  test('closing before the database opens starts no sync', async () => {
    const sync = syncProbe()
    const device = openWith(openUpgraded, sync.spec)

    device.close()
    await device.status.settled

    expect(sync.wake).not.toHaveBeenCalled()
  })

  test('closing after the database opens stops sync', async () => {
    const sync = syncProbe()
    const device = openWith(openUpgraded, sync.spec)
    await device.status.settled

    device.close()

    expect(sync.stop).toHaveBeenCalledOnce()
  })
})
