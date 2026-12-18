import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { sendChangesMock } = vi.hoisted(() => ({ sendChangesMock: vi.fn() }))

vi.mock('@/api/changes', () => ({ sendChanges: sendChangesMock }))

import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createChanges, createSender, defineWrite, newChangeId } from '@/sync'
import { openNodeDatabase } from '@tests/helpers/node-database.js'

let db
let changes
let target
let sender
let server_log
let current

const addNote = defineWrite('add_note', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  return ['notes']
})

async function openChanges(path) {
  const database = openNodeDatabase(path)
  await upgradeDatabase(database, changeUpgrades)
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
  let release
  const gate = new Promise((resolve) => (release = resolve))
  sendChangesMock.mockImplementationOnce(async (outgoing) => {
    await gate
    return serverAppend(outgoing)
  })
  return () => release()
}

async function record(body, member_id = 'member-a') {
  const change_id = newChangeId()
  await changes.run(addNote, { change_id, member_id, args: { body } })
  return change_id
}

async function recordMany(total, member_id = 'member-a') {
  const ids = []
  for (let index = 0; index < total; index++) ids.push(await record(`note-${index}`, member_id))
  return ids
}

async function unsentIds(member_id = 'member-a') {
  const entries = await changes.readUnsent(member_id)
  return entries.map((entry) => entry.change_id)
}

function sentIds(call) {
  return sendChangesMock.mock.calls[call][0].map((entry) => entry.change_id)
}

function readsFor(member_id) {
  return changes.readUnsent.mock.calls.filter(([read_member]) => read_member === member_id).length
}

function settle() {
  return new Promise((resolve) => setImmediate(resolve))
}

function follow(member_id) {
  current = member_id
  void sender.kick()
}

function startSender(source = changes) {
  sender = createSender(source, () => current, target)
  source.onLogged(() => void sender.kick())
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  server_log = new Map()
  current = null
  sendChangesMock.mockReset()
  sendChangesMock.mockImplementation(async (outgoing) => serverAppend(outgoing))
  target = new EventTarget()
  db = await openChanges()
  changes = createChanges(db)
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
    expect(await unsentIds()).toEqual([])
  })

  test('more than one batch of changes all arrive, in order', async () => {
    const ids = await recordMany(1201)

    follow('member-a')
    await sender.kick()
    await settle()

    expect(sendChangesMock).toHaveBeenCalledTimes(3)
    expect([...server_log.keys()]).toEqual(ids)
    expect(await unsentIds()).toEqual([])
  })

  test('two kicks at once make one send, and a change logged mid-flight goes right after', async () => {
    const first = await record('first')
    const release = deferredSend()

    follow('member-a')
    void sender.kick()
    void sender.kick()
    await settle()

    expect(sendChangesMock).toHaveBeenCalledOnce()

    const second = await record('second')
    release()
    await settle()

    expect(sendChangesMock).toHaveBeenCalledTimes(2)
    expect(sentIds(0)).toEqual([first])
    expect(sentIds(1)).toEqual([second])
  })

  test('with no member followed, kicks send nothing', async () => {
    const ids = await recordMany(2)

    follow(null)
    await sender.kick()
    await settle()

    expect(sendChangesMock).not.toHaveBeenCalled()
    expect(await unsentIds()).toEqual(ids)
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

    expect(sendChangesMock).toHaveBeenCalledTimes(2)
    expect(sentIds(0)).toEqual([a_first])
    expect(sentIds(1)).toEqual(b_ids)
    expect(readsFor('member-a')).toBe(1)
    expect(await unsentIds('member-a')).toEqual([a_second])
    expect(await unsentIds('member-b')).toEqual([])
  })
  test("a new member starts with a fresh backoff, not the last member's", async () => {
    sendChangesMock.mockRejectedValue(new Error('offline'))
    await record('a-first', 'member-a')
    await record('b-first', 'member-b')

    follow('member-a')
    await settle()
    await vi.advanceTimersByTimeAsync(2000)
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(2)

    follow('member-b')
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(3)

    await vi.advanceTimersByTimeAsync(2000)
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(4)
    expect(sentIds(3)).toEqual(await unsentIds('member-b'))
  })

  test('the same member coming back keeps their backoff', async () => {
    sendChangesMock.mockRejectedValue(new Error('offline'))
    await record('a-first', 'member-a')

    follow('member-a')
    await settle()
    await vi.advanceTimersByTimeAsync(2000)
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(2)

    follow(null)
    follow('member-a')
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(3)

    await vi.advanceTimersByTimeAsync(7999)
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(1)
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(4)
  })
})

describe('stopping', () => {
  test('a stopped sender sends nothing', async () => {
    await record('kept')

    sender.stop()
    follow('member-a')
    await settle()

    expect(sendChangesMock).not.toHaveBeenCalled()
  })
})

describe('retrying', () => {
  test('a failure retries at 2s then 4s, and a success resets the delay', async () => {
    sendChangesMock.mockRejectedValue(new Error('offline'))
    await record('first')

    follow('member-a')
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1999)
    expect(sendChangesMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(3999)
    expect(sendChangesMock).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(3)

    sendChangesMock.mockImplementation(async (outgoing) => serverAppend(outgoing))
    await vi.advanceTimersByTimeAsync(8000)
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(4)
    expect(await unsentIds()).toEqual([])

    sendChangesMock.mockRejectedValue(new Error('offline'))
    await record('second')
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(5)

    await vi.advanceTimersByTimeAsync(2000)
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(6)
  })

  test('online and focus retry only after a failure', async () => {
    follow('member-a')
    await settle()
    vi.spyOn(changes, 'readUnsent')

    target.dispatchEvent(new Event('online'))
    target.dispatchEvent(new Event('focus'))
    await settle()
    expect(changes.readUnsent).not.toHaveBeenCalled()

    sendChangesMock.mockRejectedValueOnce(new Error('offline'))
    await record('first')
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(1)

    target.dispatchEvent(new Event('focus'))
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(2)
    expect(await unsentIds()).toEqual([])

    target.dispatchEvent(new Event('online'))
    await settle()
    expect(sendChangesMock).toHaveBeenCalledTimes(2)
  })

  test('a change stored but unacknowledged is resent and kept once', async () => {
    const made = await record('once')
    sendChangesMock.mockImplementationOnce(async (outgoing) => {
      serverAppend(outgoing)
      throw new Error('reply lost')
    })

    follow('member-a')
    await settle()
    expect(server_log.size).toBe(1)
    expect(await unsentIds()).toEqual([made])

    await vi.advanceTimersByTimeAsync(2000)
    await settle()

    expect(sendChangesMock).toHaveBeenCalledTimes(2)
    expect([...server_log.keys()]).toEqual([made])
    expect(await unsentIds()).toEqual([])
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
    const before_changes = createChanges(before)
    const ids = []

    for (const body of ['first', 'second', 'third']) {
      const change_id = newChangeId()
      await before_changes.run(addNote, { change_id, member_id: 'member-a', args: { body } })
      ids.push(change_id)
    }
    await before.close()

    const reopened = await openChanges(path)
    const reopened_changes = createChanges(reopened)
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
