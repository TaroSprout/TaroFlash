import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { sql } from 'drizzle-orm'

import { upgradeDatabase } from '@/platform/database/upgrade'
import { createDeviceEngine } from '@/sync/engine'
import { SEND_BATCH_LIMIT } from '@/sync/send'
import { readPending } from '@/sync/unsent'
import { changeUpgrades } from '@/sync/upgrades'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { notes } from '@tests/helpers/note-tables.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { lastUnsentId, sentIds, unsentIds } from '@tests/helpers/unsent-changes.js'

const sendMock = vi.fn()
const pullMock = vi.fn()

let db
let engine
let sync

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.run(sql`insert into notes (body) values (${args.body})`)
})

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }, index) => ({ change_id, seq: index + 1 })))
}

async function pendingIds(database, member_id = 'member-a') {
  const entries = await readPending(database, member_id)
  return entries.map(({ change_id }) => change_id)
}

async function record(body, member_id = 'member-a') {
  await engine.writes.addNote(member_id, { body })
  return lastUnsentId(db, member_id)
}

async function recordMany(total) {
  const ids = []
  for (let index = 0; index < total; index++) ids.push(await record(`note-${index}`))
  return ids
}

function sendFor(member_id = 'member-a') {
  sync = startFakeSync(engine, { send: sendMock, pull: pullMock })
  return sync.follow(member_id)
}

beforeEach(async () => {
  sync = null
  sendMock.mockReset()
  sendMock.mockImplementation(echo)
  pullMock.mockReset()
  pullMock.mockResolvedValue({ entries: [], has_more: false })
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades())
  await db.exec('create table notes (body text)')
  engine = createDeviceEngine(db, { writes: { addNote }, tables: [notes] })
})

afterEach(async () => {
  sync?.stop()
  await db.close()
})

describe('sending a batch', () => {
  test('an empty log sends nothing', async () => {
    await sendFor()

    expect(sendMock).not.toHaveBeenCalled()
  })

  test('sends in logged order without the member id and clears what was sent', async () => {
    const first = await record('first')
    const second = await record('second')

    await sendFor()

    expect(sendMock.mock.calls[0][0]).toEqual([
      { change_id: first, write_name: 'add_note', format: 1, args: { body: 'first' } },
      { change_id: second, write_name: 'add_note', format: 1, args: { body: 'second' } }
    ])
    expect(await unsentIds(db)).toEqual([])
  })

  test("sends only the given member's changes", async () => {
    const mine = await record('mine', 'member-a')
    const theirs = await record('theirs', 'member-b')

    await sendFor()

    expect(sentIds(sendMock)).toEqual([mine])
    expect(await unsentIds(db, 'member-b')).toEqual([theirs])
  })

  test('a full batch is followed by another that sends the rest', async () => {
    const ids = await recordMany(SEND_BATCH_LIMIT + 1)

    await sendFor()

    expect(sendMock).toHaveBeenCalledTimes(2)
    expect(sentIds(sendMock, 0)).toEqual(ids.slice(0, SEND_BATCH_LIMIT))
    expect(sentIds(sendMock, 1)).toEqual(ids.slice(SEND_BATCH_LIMIT))
    expect(await unsentIds(db)).toEqual([])
  })

  test('clears only the ids the server returned', async () => {
    const first = await record('first')
    const second = await record('second')
    sendMock.mockResolvedValueOnce([{ change_id: first, seq: 1 }])

    await sendFor()

    expect(await unsentIds(db)).toEqual([second])
  })

  test('a stored change stays pending and is not sent again on the next pass', async () => {
    const stored = await record('stored')

    await sendFor()
    await sync.pass()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(sentIds(sendMock)).toEqual([stored])
    expect(await pendingIds(db)).toEqual([stored])
  })

  test('a rejected send leaves every change unsent', async () => {
    const ids = await recordMany(2)
    sendMock.mockRejectedValueOnce(new Error('offline'))

    await sendFor()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(await unsentIds(db)).toEqual(ids)
  })

  test('sends nothing with no member followed', async () => {
    const ids = await recordMany(2)

    await sendFor(null)

    expect(sendMock).not.toHaveBeenCalled()
    expect(await unsentIds(db)).toEqual(ids)
  })

  test('a reply that clears nothing fails the pass before the pull', async () => {
    const ids = await recordMany(1)
    sendMock.mockResolvedValueOnce([{ change_id: 'unknown', seq: 1 }])

    await sendFor()

    expect(pullMock).not.toHaveBeenCalled()
    expect(await unsentIds(db)).toEqual(ids)
  })
})
