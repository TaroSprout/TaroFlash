import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { sql } from 'drizzle-orm'

import { upgradeDatabase } from '@/platform/database/upgrade'
import { createDeviceEngine } from '@/sync/engine'
import { readCursor } from '@/sync/pulled-page'
import { SEND_BATCH_LIMIT } from '@/sync/send'
import { SYNC_INTERVAL_MS } from '@/sync/sync-loop'
import { changeUpgrades } from '@/sync/upgrades'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { notes } from '@tests/helpers/note-tables.js'
import { createChangeServer } from '@tests/helpers/change-server.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { columnValues } from '@tests/helpers/query-rows.js'
import { holdOnce } from '@tests/helpers/spies.js'
import { pluck } from '@tests/helpers/pluck.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { pendingLog, sentIds, unsentIds } from '@tests/helpers/unsent-changes.js'
import { setDocumentVisibility } from '@tests/helpers/visibility.js'

const FIRST_BACKOFF_MS = 2_000

const sendMock = vi.fn()
const pullMock = vi.fn()

let db
let engine
let target
let is_online
let current
let server
let sync
let halts
let switchTo
let pulled_for

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.run(sql`insert into notes (body) values (${args.body})`)
  if (args.body === 'switch') current = switchTo
})

const addNoteV2 = passThroughWrite('add_note', 2, addNote.apply)

async function openChanges(path) {
  const database = openNodeDatabase(path)
  await upgradeDatabase(database, changeUpgrades())
  await database.exec('create table if not exists notes (body text)')
  return database
}

function serverIds(member = 'member-a') {
  return pluck(server.entries(member), 'change_id')
}

function otherDevice(body, member = 'member-a', format = 1) {
  const change = { change_id: crypto.randomUUID(), write_name: 'add_note', format, args: { body } }
  return server.send(member)([change])
}

function loggedWith(entries, body) {
  return entries.findLast((entry) => entry.args.body === body)
}

async function record(body, member_id = 'member-a') {
  await engine.writes.addNote(member_id, { body })
  const unsent = await (await pendingLog(db)).unsent(member_id)
  const logged = loggedWith(unsent, body) ?? loggedWith(server.entries(member_id), body)
  return logged.change_id
}

async function recordMany(total, member_id = 'member-a') {
  const ids = []
  for (let index = 0; index < total; index++) ids.push(await record(`note-${index}`, member_id))
  return ids
}

function noteBodies() {
  return columnValues(db, 'select body from notes')
}

function settle() {
  return new Promise((resolve) => setImmediate(resolve))
}

async function advance(ms) {
  await vi.advanceTimersByTimeAsync(ms)
  await settle()
}

function follow(member_id) {
  current = member_id
  void sync.pass()
}

function runPass() {
  current = 'member-a'
  return sync.pass()
}

function leaveAfterSend(batch) {
  current = null
  return server.send('member-a')(batch)
}

function startSync(device = engine) {
  sync = startFakeSync(device, {
    send: sendMock,
    pull: pullMock,
    member: () => current,
    online: () => is_online
  })
  target = sync.target
  halts = sync.halts
}

function everyTrigger() {
  setDocumentVisibility('visible')
  target.dispatchEvent(new Event('online'))
  return advance(SYNC_INTERVAL_MS)
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  server = createChangeServer()
  current = null
  is_online = true
  sendMock.mockReset()
  sendMock.mockImplementation((batch) => server.send(current)(batch))
  pullMock.mockReset()
  pulled_for = []
  pullMock.mockImplementation((after, limit) => {
    pulled_for.push(current)
    return server.pull(current)(after, limit)
  })
  db = await openChanges()
  engine = await createDeviceEngine(db, { writes: { addNote }, tables: [notes] })
  startSync()
})

afterEach(async () => {
  sync.stop()
  vi.restoreAllMocks()
  vi.useRealTimers()
  await db.close()
})

describe('a sync pass', () => {
  test('a logged change is sent, then the same pass pulls what another device appended', async () => {
    follow('member-a')
    await settle()
    sendMock.mockClear()
    pullMock.mockClear()

    await otherDevice('remote')
    const made = await record('mine')
    await settle()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).toHaveBeenCalledOnce()
    expect(sendMock.mock.invocationCallOrder[0]).toBeLessThan(pullMock.mock.invocationCallOrder[0])
    expect(serverIds()).toContain(made)
    expect(await noteBodies()).toContain('remote')
    expect(await unsentIds(db)).toEqual([])
  })

  test('following a member with unsent changes sends them, then pulls, on one kick', async () => {
    const ids = await recordMany(2)
    await settle()
    expect(sendMock).not.toHaveBeenCalled()

    follow('member-a')
    await settle()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).toHaveBeenCalledOnce()
    expect(sendMock.mock.invocationCallOrder[0]).toBeLessThan(pullMock.mock.invocationCallOrder[0])
    expect(serverIds()).toEqual(ids)
  })

  test('more than one batch of changes all arrive, in order, before the pull starts', async () => {
    const ids = await recordMany(1201)

    follow('member-a')
    await settle()

    const last_send = sendMock.mock.invocationCallOrder[2]

    expect(sendMock).toHaveBeenCalledTimes(3)
    expect(pullMock.mock.invocationCallOrder[0]).toBeGreaterThan(last_send)
    expect(serverIds()).toEqual(ids)
    expect(await unsentIds(db)).toEqual([])
  })

  test('two kicks at once make one pass, and a change logged mid-pass lands before the kick resolves', async () => {
    const first = await record('first')
    const release = holdOnce(sendMock, server.send('member-a'))

    const kicked = runPass()
    void sync.pass()
    await settle()
    expect(sendMock).toHaveBeenCalledOnce()

    const second = await record('second')
    release()
    await kicked

    expect(sendMock).toHaveBeenCalledTimes(2)
    expect(pullMock).toHaveBeenCalledTimes(2)
    expect(sentIds(sendMock, 0)).toEqual([first])
    expect(sentIds(sendMock, 1)).toEqual([second])
  })

  test('with no member followed, nothing is sent or pulled and changes stay', async () => {
    const ids = await recordMany(2)

    follow(null)
    await everyTrigger()

    expect(sendMock).not.toHaveBeenCalled()
    expect(pullMock).not.toHaveBeenCalled()
    expect(await unsentIds(db)).toEqual(ids)
  })

  test('sends every full batch, then pulls once', async () => {
    await recordMany(SEND_BATCH_LIMIT * 2 + 1)
    pullMock.mockResolvedValue({ entries: [], has_more: false })

    await runPass()

    const last_send = sendMock.mock.invocationCallOrder[2]

    expect(sendMock).toHaveBeenCalledTimes(3)
    expect(pullMock).toHaveBeenCalledOnce()
    expect(pullMock.mock.invocationCallOrder[0]).toBeGreaterThan(last_send)
  })

  test('a member change after sending skips the pull', async () => {
    await recordMany(1)
    sendMock.mockImplementationOnce(leaveAfterSend)

    await runPass()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).not.toHaveBeenCalled()
  })

  test('a member change between batches stops sending', async () => {
    await recordMany(SEND_BATCH_LIMIT + 1)
    sendMock.mockImplementationOnce(leaveAfterSend)

    await runPass()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).not.toHaveBeenCalled()
  })

  test('a failed send skips the pull', async () => {
    await recordMany(1)
    sendMock.mockRejectedValueOnce(new Error('network'))

    await runPass()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).not.toHaveBeenCalled()
  })

  test("a pull that needs an update halts the member as the pass's outcome", async () => {
    const newer = pulledEntry({ write_name: 'add_note', format: 2, args: { body: 'newer' } })
    pullMock.mockResolvedValueOnce({ entries: [newer], has_more: false })

    await runPass()

    expect(halts).toHaveBeenCalledOnce()
    expect(halts).toHaveBeenCalledWith('member-a')
  })
})

describe('triggers', () => {
  test('each interval runs a pass that pulls what another device appended', async () => {
    follow('member-a')
    await settle()

    await otherDevice('remote')
    await advance(SYNC_INTERVAL_MS)

    expect(pullMock).toHaveBeenCalledTimes(2)
    expect(await noteBodies()).toContain('remote')
  })

  test('returning to the foreground runs a pass; going to the background does not', async () => {
    current = 'member-a'

    setDocumentVisibility('hidden')
    await settle()
    expect(pullMock).not.toHaveBeenCalled()

    setDocumentVisibility('visible')
    await settle()
    expect(pullMock).toHaveBeenCalledOnce()
  })

  test('coming back online runs a pass straight away, even with no failure', async () => {
    current = 'member-a'

    target.dispatchEvent(new Event('online'))
    await settle()

    expect(pullMock).toHaveBeenCalledOnce()
  })

  test('the interval, foreground and online triggers do nothing after stopping', async () => {
    current = 'member-a'
    await engine.writes.addNote('member-a', { body: 'kept' })

    sync.stop()
    await everyTrigger()

    expect(sendMock).not.toHaveBeenCalled()
    expect(pullMock).not.toHaveBeenCalled()
  })
})

describe('switching members', () => {
  test("a switch mid-pass cuts the old member's pass and syncs the new member", async () => {
    const a_first = await record('a-first', 'member-a')
    const release = holdOnce(sendMock, server.send('member-a'))

    follow('member-a')
    await settle()

    const a_second = await record('a-second', 'member-a')
    const b_ids = await recordMany(2, 'member-b')

    follow('member-b')
    release()
    await settle()

    expect(sendMock).toHaveBeenCalledTimes(2)
    expect(sentIds(sendMock, 0)).toEqual([a_first])
    expect(sentIds(sendMock, 1)).toEqual(b_ids)
    expect(pulled_for).toEqual(['member-b'])
    expect(await unsentIds(db, 'member-a')).toEqual([a_second])
    expect(await unsentIds(db, 'member-b')).toEqual([])
  })

  test("a new member starts with a fresh backoff, not the last member's", async () => {
    pullMock.mockRejectedValue(new Error('network'))

    follow('member-a')
    await settle()
    await advance(FIRST_BACKOFF_MS)
    expect(pullMock).toHaveBeenCalledTimes(2)

    follow('member-b')
    await settle()
    expect(pullMock).toHaveBeenCalledTimes(3)

    await advance(FIRST_BACKOFF_MS)
    expect(pullMock).toHaveBeenCalledTimes(4)
  })
})

describe('retrying', () => {
  test('a failed send skips the pull, and the retry at 2s runs the whole pass', async () => {
    sendMock.mockRejectedValueOnce(new Error('network'))
    await record('first')

    follow('member-a')
    await settle()
    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).not.toHaveBeenCalled()

    await advance(FIRST_BACKOFF_MS - 1)
    expect(sendMock).toHaveBeenCalledOnce()

    await advance(1)
    expect(sendMock).toHaveBeenCalledTimes(2)
    expect(pullMock).toHaveBeenCalledOnce()
    expect(await unsentIds(db)).toEqual([])
  })

  test('a failed pull after a send retries the pass, and a success resets the delay', async () => {
    pullMock.mockRejectedValueOnce(new Error('network'))
    await record('first')

    follow('member-a')
    await settle()
    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).toHaveBeenCalledOnce()
    expect(await unsentIds(db)).toEqual([])

    await advance(FIRST_BACKOFF_MS)
    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).toHaveBeenCalledTimes(2)

    pullMock.mockRejectedValueOnce(new Error('network'))
    void sync.pass()
    await settle()
    expect(pullMock).toHaveBeenCalledTimes(3)

    await advance(FIRST_BACKOFF_MS - 1)
    expect(pullMock).toHaveBeenCalledTimes(3)
    await advance(1)
    expect(pullMock).toHaveBeenCalledTimes(4)
  })

  test('a change stored but unacknowledged is resent and kept once', async () => {
    const made = await record('once')
    sendMock.mockImplementationOnce(async (batch) => {
      await server.send('member-a')(batch)
      throw new Error('reply lost')
    })

    follow('member-a')
    await settle()
    expect(serverIds()).toEqual([made])
    expect(await unsentIds(db)).toEqual([made])

    await advance(FIRST_BACKOFF_MS)

    expect(sendMock).toHaveBeenCalledTimes(2)
    expect(serverIds()).toEqual([made])
    expect(await unsentIds(db)).toEqual([])
  })
})

describe('offline', () => {
  test('a logged change sends nothing and schedules no retry, then goes on reconnect', async () => {
    is_online = false
    follow('member-a')
    await settle()
    const timers = vi.getTimerCount()

    const made = await record('offline')
    await settle()

    expect(sendMock).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(timers)

    is_online = true
    target.dispatchEvent(new Event('online'))
    await settle()

    expect(serverIds()).toEqual([made])
    expect(await unsentIds(db)).toEqual([])
  })

  test('no interval, foreground or logged-change kick runs a pass', async () => {
    is_online = false
    follow('member-a')

    await record('offline')
    setDocumentVisibility('visible')
    await advance(SYNC_INTERVAL_MS)

    expect(sendMock).not.toHaveBeenCalled()
    expect(pullMock).not.toHaveBeenCalled()
  })

  test('a pass that fails because the connection dropped enters no backoff', async () => {
    pullMock.mockImplementationOnce(async () => {
      is_online = false
      throw new Error('network')
    })

    follow('member-a')
    await settle()
    is_online = true
    await advance(FIRST_BACKOFF_MS)

    expect(pullMock).toHaveBeenCalledOnce()
  })

  test('a pass queued mid-pass does not start once the connection drops', async () => {
    const release = holdOnce(pullMock, server.pull('member-a'))

    follow('member-a')
    void sync.pass()
    await settle()
    is_online = false
    release()
    await settle()

    expect(pullMock).toHaveBeenCalledOnce()
  })

  test('a connection that drops after a send starts no pull in that pass', async () => {
    await record('sent')
    sendMock.mockImplementationOnce(async (batch) => {
      const stored = await server.send('member-a')(batch)
      is_online = false
      return stored
    })

    follow('member-a')
    await settle()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).not.toHaveBeenCalled()

    is_online = true
    target.dispatchEvent(new Event('online'))
    await settle()

    expect(pullMock).toHaveBeenCalledOnce()
  })

  test('reconnecting runs a pass at once, even with a retry pending', async () => {
    pullMock.mockRejectedValueOnce(new Error('network'))

    follow('member-a')
    await settle()

    target.dispatchEvent(new Event('online'))
    await settle()
    expect(pullMock).toHaveBeenCalledTimes(2)

    await advance(FIRST_BACKOFF_MS)
    expect(pullMock).toHaveBeenCalledTimes(2)
  })
})

describe('needing an update', () => {
  test('a pulled entry newer than this app halts the member once, after sending what came before', async () => {
    const before = await record('before')
    await otherDevice('newer', 'member-a', 2)

    follow('member-a')
    await settle()

    expect(serverIds()).toContain(before)
    expect(halts).toHaveBeenCalledOnce()
    expect(halts).toHaveBeenCalledWith('member-a')
  })

  test('after a halt, no trigger sends or pulls and new changes stay unsent', async () => {
    await otherDevice('newer', 'member-a', 2)
    follow('member-a')
    await settle()
    sendMock.mockClear()
    pullMock.mockClear()

    const held = await record('held')
    void sync.pass()
    await everyTrigger()

    expect(sendMock).not.toHaveBeenCalled()
    expect(pullMock).not.toHaveBeenCalled()
    expect(halts).toHaveBeenCalledOnce()
    expect(await unsentIds(db)).toEqual([held])
  })

  test('a halt found after switching members still holds when the first member returns', async () => {
    switchTo = 'member-b'
    await otherDevice('switch', 'member-a')
    await otherDevice('newer', 'member-a', 2)

    follow('member-a')
    await settle()
    expect(halts).not.toHaveBeenCalled()

    const held = await record('held')
    sendMock.mockClear()
    follow('member-a')
    await settle()

    expect(halts).toHaveBeenCalledOnce()
    expect(halts).toHaveBeenCalledWith('member-a')
    expect(sendMock).not.toHaveBeenCalled()
    expect(await unsentIds(db)).toEqual([held])
  })

  test('a different member still sends and pulls', async () => {
    await otherDevice('newer', 'member-a', 2)
    follow('member-a')
    await settle()

    await otherDevice('b-remote', 'member-b')
    const made = await record('b-own', 'member-b')
    follow('member-b')
    await settle()

    expect(serverIds('member-b')).toContain(made)
    expect(await noteBodies()).toContain('b-remote')
  })

  test('after a refresh into an app that knows the entry, held changes are sent and the pull applies past it', async () => {
    await otherDevice('newer', 'member-a', 2)
    follow('member-a')
    await settle()
    const held = await record('held')
    sync.stop()

    engine = await createDeviceEngine(db, { writes: { addNote: addNoteV2 }, tables: [notes] })
    startSync()
    follow('member-a')
    await settle()

    expect(serverIds()).toContain(held)
    expect(await unsentIds(db)).toEqual([])
    expect(await noteBodies()).toContain('newer')
    expect(await readCursor(db, 'member-a')).toBe(2)
    expect(halts).not.toHaveBeenCalled()
  })
})

describe('reloading', () => {
  let dir

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'sync-loop-'))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  test('changes logged before a reload are sent after it, in order', async () => {
    const path = join(dir, 'device.db')
    const before = await openChanges(path)
    const before_engine = await createDeviceEngine(before, { writes: { addNote }, tables: [notes] })
    const ids = []

    for (const body of ['first', 'second', 'third']) {
      await before_engine.writes.addNote('member-a', { body })
    }
    ids.push(...(await unsentIds(before)))
    await before.close()

    const reopened = await openChanges(path)
    const reopened_engine = await createDeviceEngine(reopened, {
      writes: { addNote },
      tables: [notes]
    })
    sync.stop()
    startSync(reopened_engine)
    follow('member-a')
    await settle()

    const left = await (await pendingLog(reopened)).unsent('member-a')
    await reopened.close()

    expect(serverIds()).toEqual(ids)
    expect(left).toEqual([])
  })
})
