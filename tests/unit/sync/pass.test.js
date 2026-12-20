import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { sql } from 'drizzle-orm'

import { upgradeDatabase } from '@/platform/database/upgrade'
import { createDeviceEngine } from '@/sync/engine'
import { SEND_BATCH_LIMIT } from '@/sync/send'
import { changeUpgrades } from '@/sync/upgrades'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { notes } from '@tests/helpers/note-tables.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'

const sendMock = vi.fn()
const pullMock = vi.fn()

let db
let engine
let sync
let current
let order

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.run(sql`insert into notes (body) values (${args.body})`)
})

function echo(outgoing) {
  order.push('send')
  return Promise.resolve(outgoing.map(({ change_id }) => ({ change_id })))
}

function caughtUp() {
  order.push('pull')
  return Promise.resolve({ entries: [], has_more: false })
}

async function recordMany(total) {
  for (let index = 0; index < total; index++) {
    await engine.writes.addNote('member-a', { body: `note-${index}` })
  }
}

function startSync() {
  sync = startFakeSync(engine, { send: sendMock, pull: pullMock, member: () => current })
}

function runPass() {
  current = 'member-a'
  return sync.pass()
}

beforeEach(async () => {
  order = []
  current = null
  sendMock.mockReset()
  sendMock.mockImplementation(echo)
  pullMock.mockReset()
  pullMock.mockImplementation(caughtUp)
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades())
  await db.exec('create table notes (body text)')
  engine = createDeviceEngine(db, { writes: { addNote }, tables: [notes] })
})

afterEach(async () => {
  sync.stop()
  await db.close()
})

describe('a sync pass', () => {
  test('sends every full batch, then pulls once', async () => {
    await recordMany(SEND_BATCH_LIMIT * 2 + 1)
    startSync()

    await runPass()

    expect(order).toEqual(['send', 'send', 'send', 'pull'])
  })

  test('a member change after sending skips the pull', async () => {
    await recordMany(1)
    sendMock.mockImplementationOnce((outgoing) => {
      current = null
      return echo(outgoing)
    })
    startSync()

    await runPass()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).not.toHaveBeenCalled()
  })

  test('a member change between batches stops sending', async () => {
    await recordMany(SEND_BATCH_LIMIT + 1)
    sendMock.mockImplementationOnce((outgoing) => {
      current = null
      return echo(outgoing)
    })
    startSync()

    await runPass()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).not.toHaveBeenCalled()
  })

  test('a failed send skips the pull', async () => {
    await recordMany(1)
    sendMock.mockRejectedValueOnce(new Error('network'))
    startSync()

    await runPass()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(pullMock).not.toHaveBeenCalled()
  })

  test("a pull that needs an update halts the member as the pass's outcome", async () => {
    const newer = pulledEntry({ write_name: 'add_note', format: 2, args: { body: 'newer' } })
    pullMock.mockResolvedValueOnce({ entries: [newer], has_more: false })
    startSync()

    await runPass()

    expect(sync.halts).toHaveBeenCalledOnce()
    expect(sync.halts).toHaveBeenCalledWith('member-a')
  })
})
