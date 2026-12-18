import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { sendChangesMock } = vi.hoisted(() => ({ sendChangesMock: vi.fn() }))

vi.mock('@/api/changes', () => ({ sendChanges: sendChangesMock }))

import { upgradeDatabase } from '@/platform/database/upgrade'
import {
  changeUpgrades,
  createChanges,
  defineWrite,
  newChangeId,
  sendBatch,
  SEND_BATCH_LIMIT
} from '@/sync'
import { openNodeDatabase } from '@tests/helpers/node-database.js'

let db
let changes

const addNote = defineWrite('add_note', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  return ['notes']
})

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }, index) => ({ change_id, seq: index + 1 })))
}

async function record(body, member_id = 'member-a') {
  const change_id = newChangeId()
  await changes.run(addNote, { change_id, member_id, args: { body } })
  return change_id
}

async function recordMany(total) {
  const ids = []
  for (let index = 0; index < total; index++) ids.push(await record(`note-${index}`))
  return ids
}

async function unsentIds(member_id = 'member-a') {
  const entries = await changes.readUnsent(member_id)
  return entries.map((entry) => entry.change_id)
}

function sentIds(call = 0) {
  return sendChangesMock.mock.calls[call][0].map((entry) => entry.change_id)
}

const current = () => true

beforeEach(async () => {
  sendChangesMock.mockReset()
  sendChangesMock.mockImplementation(echo)
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  await db.exec('create table notes (body text)')
  changes = createChanges(db)
})

afterEach(async () => {
  await db.close()
})

describe('sendBatch', () => {
  test('an empty log sends nothing', async () => {
    expect(await sendBatch(changes, 'member-a', current)).toBe('empty')
    expect(sendChangesMock).not.toHaveBeenCalled()
  })

  test('sends in logged order without the member id and clears what was sent', async () => {
    const first = await record('first')
    const second = await record('second')

    const outcome = await sendBatch(changes, 'member-a', current)

    expect(outcome).toBe('drained')
    expect(sendChangesMock.mock.calls[0][0]).toEqual([
      { change_id: first, write_name: 'add_note', format: 1, args: { body: 'first' } },
      { change_id: second, write_name: 'add_note', format: 1, args: { body: 'second' } }
    ])
    expect(await unsentIds()).toEqual([])
  })

  test("sends only the given member's changes", async () => {
    const mine = await record('mine', 'member-a')
    const theirs = await record('theirs', 'member-b')

    await sendBatch(changes, 'member-a', current)

    expect(sentIds()).toEqual([mine])
    expect(await unsentIds('member-b')).toEqual([theirs])
  })

  test('a full batch reports more, and the next call sends the rest', async () => {
    const ids = await recordMany(SEND_BATCH_LIMIT + 1)

    expect(await sendBatch(changes, 'member-a', current)).toBe('more')
    expect(sentIds(0)).toEqual(ids.slice(0, SEND_BATCH_LIMIT))

    expect(await sendBatch(changes, 'member-a', current)).toBe('drained')
    expect(sentIds(1)).toEqual(ids.slice(SEND_BATCH_LIMIT))
    expect(await unsentIds()).toEqual([])
  })

  test('clears only the ids the server returned', async () => {
    const first = await record('first')
    const second = await record('second')
    sendChangesMock.mockResolvedValueOnce([{ change_id: first, seq: 1 }])

    await sendBatch(changes, 'member-a', current)

    expect(await unsentIds()).toEqual([second])
  })

  test('a rejected send leaves every change unsent and rethrows', async () => {
    const ids = await recordMany(2)
    const failure = new Error('offline')
    sendChangesMock.mockRejectedValueOnce(failure)

    await expect(sendBatch(changes, 'member-a', current)).rejects.toBe(failure)

    expect(await unsentIds()).toEqual(ids)
  })

  test('sends nothing once the member is no longer current', async () => {
    const ids = await recordMany(2)

    expect(await sendBatch(changes, 'member-a', () => false)).toBe('empty')

    expect(sendChangesMock).not.toHaveBeenCalled()
    expect(await unsentIds()).toEqual(ids)
  })

  test('a reply that clears nothing throws', async () => {
    const ids = await recordMany(1)
    sendChangesMock.mockResolvedValueOnce([{ change_id: 'unknown', seq: 1 }])

    await expect(sendBatch(changes, 'member-a', current)).rejects.toThrow()

    expect(await unsentIds()).toEqual(ids)
  })
})
