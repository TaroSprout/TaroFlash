import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

import { createWriteRegistry } from '@/sync/registry'
import { readUnsent } from '@/sync/unsent'
import { deviceTables } from '@/data/device-tables'
import { deviceWrites } from '@/data/device-writes'
import { reviewWrites } from '@/data/reviews'
import {
  loggedArgs,
  loggedEntry,
  openDeviceEngine,
  replayEntries,
  seedCard,
  seedDeck
} from '@tests/helpers/device-engine.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { pulledEntry, sentLog } from '@tests/helpers/pulled-entry.js'
import { firstRow } from '@tests/helpers/query-rows.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'
import { watchTouched } from '@tests/helpers/watch-probes.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const T0 = '2026-12-18T09:00:00.000Z'
const T1 = '2026-12-18T10:00:00.000Z'
const T2 = '2026-12-18T11:00:00.000Z'

let db
let engine
let device
let sync

const sendMock = vi.fn()
const pullMock = vi.fn()

async function openDevice() {
  device = await openDeviceEngine()
  ;({ db, engine } = device)
}

function lastArgs(member_id = MEMBER) {
  return loggedArgs(device, member_id)
}

async function touchedBy(write) {
  const touched = watchTouched(engine, deviceTables)
  await write()
  return touched.names()
}

function addDeck(member_id = MEMBER) {
  return seedDeck(device, member_id)
}

function addCard(deck_id, member_id = MEMBER) {
  return seedCard(device, member_id, deck_id)
}

function rating(card_id, at, reps) {
  const due = new Date(at)
  const card = {
    due,
    stability: reps,
    difficulty: 5,
    elapsed_days: 0,
    scheduled_days: reps,
    reps,
    lapses: 0,
    state: 2
  }
  const log = {
    rating: 3,
    state: 2,
    due,
    stability: reps,
    difficulty: 5,
    scheduled_days: reps,
    think_ms: 1200,
    answer_ms: null,
    flip_backs: 0,
    help_used: false,
    swipe_crossed_fail: null,
    swipe_velocity: null,
    swipe_straightness: null
  }
  return { card_id, reviewed_at: new Date(at), session_id: 'session-1', card, log }
}

function rate(card_id, at, reps, member_id = MEMBER) {
  return engine.writes.rateCard(member_id, rating(card_id, at, reps))
}

function reset(deck_id, member_id = MEMBER) {
  return engine.writes.resetDeckReviews(member_id, { deck_id })
}

function builtRating(card_id, at, reps) {
  const ctx = { tx: null, member_id: MEMBER, now: new Date() }
  return reviewWrites.rateCard.build(ctx, rating(card_id, at, reps))
}

function reviewRows() {
  return db.query('select * from reviews order by card_id')
}

function logRows() {
  return db.query('select * from review_logs order by review')
}

function reviewRow(card_id) {
  return firstRow(db, 'select * from reviews where card_id = ?', [card_id])
}

function pulled(seq, write_name, args) {
  return pulledEntry({ seq, write_name, args, recorded_at: T2 })
}

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }) => ({ change_id })))
}

beforeEach(async () => {
  sync = null
  sendMock.mockReset()
  pullMock.mockReset()
  await openDevice()
})

afterEach(async () => {
  sync?.stop()
  await db.close()
})

describe('rating a card', () => {
  test('stores the schedule and one log row for the member and logs the change', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    const touched = await touchedBy(() => rate(card_id, T1, 1))
    const { change_id, args } = await loggedEntry(device, MEMBER)

    expect(touched).toEqual(['review_logs', 'reviews'])
    expect(await reviewRow(card_id)).toMatchObject({
      member_id: MEMBER,
      created_at: T1,
      last_review: T1,
      due: T1,
      reps: 1,
      learning_steps: 0,
      state: 2
    })
    const logs = await logRows()
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({
      id: args.log_id,
      card_id,
      member_id: MEMBER,
      review: T1,
      created_at: T1,
      session_id: 'session-1',
      rating: 3,
      think_ms: 1200,
      help_used: 0
    })
    expect(await unsentIds(db, MEMBER)).toContain(change_id)
  })

  test('a missing card or another member card stores nothing and is still logged', async () => {
    const their_deck = await addDeck(OTHER)
    const theirs = await addCard(their_deck, OTHER)

    const missing = await touchedBy(() => rate('missing', T1, 1))
    const foreign = await touchedBy(() => rate(theirs, T1, 1))

    expect(missing).toEqual([])
    expect(foreign).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(2)
    expect(await reviewRows()).toEqual([])
    expect(await logRows()).toEqual([])
  })

  test('mints a fresh UUIDv7 log id for every rating', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)

    await rate(card_id, T1, 1)
    const first = await lastArgs()
    await rate(card_id, T2, 2)
    const second = await lastArgs()

    expect(first.log_id[14]).toBe('7')
    expect(second.log_id[14]).toBe('7')
    expect(first.log_id).not.toBe(second.log_id)
  })

  test('a second change at the same review time keeps one log row and reports nothing', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    await rate(card_id, T1, 1)

    const again = await touchedBy(() => rate(card_id, T1, 2))

    expect(again).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(4)
    expect(await logRows()).toHaveLength(1)
    expect(await reviewRow(card_id)).toMatchObject({ reps: 1 })
  })
})

describe('newest review wins', () => {
  async function scheduleAfter(order) {
    await db.close()
    await openDevice()
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)

    for (const [at, reps] of order) await rate(card_id, at, reps)

    const row = await reviewRow(card_id)
    const logs = await logRows()
    return { row, logs }
  }

  test('ratings in either order land the later schedule and both log rows', async () => {
    const forward = await scheduleAfter([
      [T1, 1],
      [T2, 2]
    ])
    const backward = await scheduleAfter([
      [T2, 2],
      [T1, 1]
    ])

    expect(forward.row).toMatchObject({ last_review: T2, reps: 2 })
    expect(backward.row).toMatchObject({ last_review: T2, reps: 2 })
    expect(forward.logs).toHaveLength(2)
    expect(backward.logs).toHaveLength(2)
  })

  test('an older rating after a newer one leaves the schedule and only adds the log row', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    await rate(card_id, T2, 2)

    const older = await touchedBy(() => rate(card_id, T1, 1))

    expect(older).toEqual(['review_logs'])
    expect(await reviewRow(card_id)).toMatchObject({ last_review: T2, reps: 2 })
  })
})

describe('resetting a deck', () => {
  test('removes the member reviews and logs for the deck only', async () => {
    const deck_id = await addDeck()
    const other_deck = await addDeck()
    const their_deck = await addDeck(OTHER)
    const card_id = await addCard(deck_id)
    const kept = await addCard(other_deck)
    const theirs = await addCard(their_deck, OTHER)
    await rate(card_id, T1, 1)
    await rate(kept, T1, 1)
    await rate(theirs, T1, 1, OTHER)

    const touched = await touchedBy(() => reset(deck_id))

    expect(touched).toEqual(['review_logs', 'reviews'])
    const expected = [kept, theirs].sort((a, b) => a.localeCompare(b))
    const left = await reviewRows()
    const logs = await db.query('select card_id from review_logs order by card_id')
    expect(left.map((row) => row.card_id)).toEqual(expected)
    expect(logs.map((row) => row.card_id)).toEqual(expected)
  })

  test('a deck with logs but no schedule reports only the logs', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    await rate(card_id, T1, 1)
    await db.exec('delete from reviews')

    const touched = await touchedBy(() => reset(deck_id))

    expect(touched).toEqual(['review_logs'])
    expect(await logRows()).toEqual([])
  })

  test('a deck with no reviews resets nothing and is still logged', async () => {
    const deck_id = await addDeck()
    await addCard(deck_id)

    const touched = await touchedBy(() => reset(deck_id))

    expect(touched).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(3)
  })

  test('a deleted deck resets nothing and is still logged', async () => {
    const deck_id = await addDeck()
    await engine.writes.deleteDeck(MEMBER, { id: deck_id })

    const touched = await touchedBy(() => reset(deck_id))

    expect(touched).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(3)
  })
})

describe('replaying the log', () => {
  test('rate, reset, rate replayed on an empty review set keeps the last rating only', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    await rate(card_id, T1, 1)
    await reset(deck_id)
    await rate(card_id, T2, 2)
    const entries = await readUnsent(db, MEMBER)
    const review_writes = ['rate_card', 'reset_deck_reviews']
    const review_entries = entries.filter((entry) => review_writes.includes(entry.write_name))
    await db.exec('delete from review_logs')
    await db.exec('delete from reviews')

    await replayEntries(db, review_entries)

    expect(await reviewRows()).toEqual([expect.objectContaining({ card_id, last_review: T2 })])
    const logs = await logRows()
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({ review: T2 })
  })

  test('pulled ratings and a reset apply and an unsent newer rating replays on top', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    const early = builtRating(card_id, T0, 1)
    const later = builtRating(card_id, T1, 1)
    const entries = [
      pulled(1, 'rate_card', early),
      pulled(2, 'reset_deck_reviews', { deck_id }),
      pulled(3, 'rate_card', later)
    ]
    const log = sentLog(sendMock)
    sendMock.mockImplementation(echo)
    pullMock.mockResolvedValue({ entries: [], has_more: false })
    pullMock.mockImplementationOnce(async () => {
      await rate(card_id, T2, 2)
      return { entries: log(entries), has_more: false }
    })
    sync = startFakeSync(engine, { send: sendMock, pull: pullMock })

    await sync.follow(MEMBER)

    expect(await reviewRow(card_id)).toMatchObject({ last_review: T2, reps: 2 })
    const logs = await logRows()
    expect(logs.map((row) => row.review)).toEqual([T1, T2])
    expect(logs[0].id).toBe(later.log_id)
  })
})

describe('registering writes', () => {
  test('the device writes find rating and resetting at format 1', () => {
    const registry = createWriteRegistry()
    registry.register(Object.values(deviceWrites))

    const found = ['rate_card', 'reset_deck_reviews'].map((name) => registry.find(name, 1).status)

    expect(found).toEqual(['found', 'found'])
  })
})
