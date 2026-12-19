import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createDeviceEngine, createSender, sendBatch } from '@/sync'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { callsWith, holdOnce } from '@tests/helpers/spies.js'
import { sentIds, unsentIds } from '@tests/helpers/unsent-changes.js'

const sendMock = vi.fn()

let db
let engine
let changes
let target
let sender
let server_log
let current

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

function serverAppend(outgoing) {
  return outgoing.map(({ change_id }) => {
    if (!server_log.has(change_id)) server_log.set(change_id, server_log.size + 1)
    return { change_id, seq: server_log.get(change_id) }
  })
}

function deferredSend() {
  return holdOnce(sendMock, serverAppend)
}

async function record(body, member_id = 'member-a') {
  const { change_id } = await engine.writes.addNote(member_id, { body })
  return change_id
}

async function recordMany(total, member_id = 'member-a') {
  const ids = []
  for (let index = 0; index < total; index++) ids.push(await record(`note-${index}`, member_id))
  return ids
}

function settle() {
  return new Promise((resolve) => setImmediate(resolve))
}

function follow(member_id) {
  current = member_id
  void sender.kick()
}

function startSender(source = changes) {
  sender = createSender(sendBatch(source, sendMock), () => current, target)
  source.onLogged(() => void sender.kick())
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  server_log = new Map()
  current = null
  sendMock.mockReset()
  sendMock.mockImplementation(async (outgoing) => serverAppend(outgoing))
  target = new EventTarget()
  db = await openChanges()
  engine = createDeviceEngine(db, { addNote })
  changes = engine.sync
  startSender()
})

afterEach(async () => {
  sender.stop()
  vi.useRealTimers()
  await db.close()
})

describe('sending', () => {
  test("a paid member's logged change reaches the server log", async () => {
    follow('member-a')
    const made = await record('hello')
    await settle()

    expect([...server_log.keys()]).toEqual([made])
    expect(await unsentIds(changes)).toEqual([])
  })

  test('more than one batch of changes all arrive, in order', async () => {
    const ids = await recordMany(1201)

    follow('member-a')
    await sender.kick()
    await settle()

    expect(sendMock).toHaveBeenCalledTimes(3)
    expect([...server_log.keys()]).toEqual(ids)
    expect(await unsentIds(changes)).toEqual([])
  })

  test('two kicks at once make one send, and a change logged mid-flight goes right after', async () => {
    const first = await record('first')
    const release = deferredSend()

    follow('member-a')
    void sender.kick()
    void sender.kick()
    await settle()

    expect(sendMock).toHaveBeenCalledOnce()

    const second = await record('second')
    release()
    await settle()

    expect(sendMock).toHaveBeenCalledTimes(2)
    expect(sentIds(sendMock, 0)).toEqual([first])
    expect(sentIds(sendMock, 1)).toEqual([second])
  })

  test('with no member followed, kicks send nothing', async () => {
    const ids = await recordMany(2)

    follow(null)
    await sender.kick()
    await settle()

    expect(sendMock).not.toHaveBeenCalled()
    expect(await unsentIds(changes)).toEqual(ids)
  })
})

describe('switching members', () => {
  test("only the new member's changes are sent once they take over", async () => {
    const a_first = await record('a-first', 'member-a')
    const release = deferredSend()
    vi.spyOn(changes, 'readUnsent')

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
    expect(callsWith(changes.readUnsent, 'member-a').length).toBe(1)
    expect(await unsentIds(changes, 'member-a')).toEqual([a_second])
    expect(await unsentIds(changes, 'member-b')).toEqual([])
  })
  test("a new member starts with a fresh backoff, not the last member's", async () => {
    sendMock.mockRejectedValue(new Error('offline'))
    await record('a-first', 'member-a')
    await record('b-first', 'member-b')

    follow('member-a')
    await settle()
    await vi.advanceTimersByTimeAsync(2000)
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(2)

    follow('member-b')
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(3)

    await vi.advanceTimersByTimeAsync(2000)
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(4)
    expect(sentIds(sendMock, 3)).toEqual(await unsentIds(changes, 'member-b'))
  })

  test('the same member coming back keeps their backoff', async () => {
    sendMock.mockRejectedValue(new Error('offline'))
    await record('a-first', 'member-a')

    follow('member-a')
    await settle()
    await vi.advanceTimersByTimeAsync(2000)
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(2)

    follow(null)
    follow('member-a')
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(3)

    await vi.advanceTimersByTimeAsync(7999)
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(1)
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(4)
  })
})

describe('stopping', () => {
  test('a stopped sender sends nothing', async () => {
    await record('kept')

    sender.stop()
    follow('member-a')
    await settle()

    expect(sendMock).not.toHaveBeenCalled()
  })
})

describe('retrying', () => {
  test('a failure retries at 2s then 4s, and a success resets the delay', async () => {
    sendMock.mockRejectedValue(new Error('offline'))
    await record('first')

    follow('member-a')
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1999)
    expect(sendMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(3999)
    expect(sendMock).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(3)

    sendMock.mockImplementation(async (outgoing) => serverAppend(outgoing))
    await vi.advanceTimersByTimeAsync(8000)
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(4)
    expect(await unsentIds(changes)).toEqual([])

    sendMock.mockRejectedValue(new Error('offline'))
    await record('second')
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(5)

    await vi.advanceTimersByTimeAsync(2000)
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(6)
  })

  test('online and focus retry only after a failure', async () => {
    follow('member-a')
    await settle()
    vi.spyOn(changes, 'readUnsent')

    target.dispatchEvent(new Event('online'))
    target.dispatchEvent(new Event('focus'))
    await settle()
    expect(changes.readUnsent).not.toHaveBeenCalled()

    sendMock.mockRejectedValueOnce(new Error('offline'))
    await record('first')
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(1)

    target.dispatchEvent(new Event('focus'))
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(2)
    expect(await unsentIds(changes)).toEqual([])

    target.dispatchEvent(new Event('online'))
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(2)
  })

  test('a change stored but unacknowledged is resent and kept once', async () => {
    const made = await record('once')
    sendMock.mockImplementationOnce(async (outgoing) => {
      serverAppend(outgoing)
      throw new Error('reply lost')
    })

    follow('member-a')
    await settle()
    expect(server_log.size).toBe(1)
    expect(await unsentIds(changes)).toEqual([made])

    await vi.advanceTimersByTimeAsync(2000)
    await settle()

    expect(sendMock).toHaveBeenCalledTimes(2)
    expect([...server_log.keys()]).toEqual([made])
    expect(await unsentIds(changes)).toEqual([])
  })
})

describe('reloading', () => {
  let dir

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'change-sender-'))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  test('changes logged before a reload are sent after it, in order', async () => {
    const path = join(dir, 'device.db')
    const before = await openChanges(path)
    const before_engine = createDeviceEngine(before, { addNote })
    const ids = []

    for (const body of ['first', 'second', 'third']) {
      const { change_id } = await before_engine.writes.addNote('member-a', { body })
      ids.push(change_id)
    }
    await before.close()

    const reopened = await openChanges(path)
    const reopened_changes = createDeviceEngine(reopened, { addNote }).sync
    sender.stop()
    startSender(reopened_changes)
    follow('member-a')
    await settle()

    const left = await reopened_changes.readUnsent('member-a')
    await reopened.close()

    expect([...server_log.keys()]).toEqual(ids)
    expect(left).toEqual([])
  })
})
