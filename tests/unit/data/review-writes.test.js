import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { pullChangesMock } = vi.hoisted(() => ({ pullChangesMock: vi.fn() }))

vi.mock('@/api/changes', () => ({ pullChanges: pullChangesMock, sendChanges: vi.fn() }))

import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createChanges, createWriteRegistry, newChangeId } from '@/sync'
import { deviceWrites } from '@/data'
import { cardWrites, newCardChange } from '@/data/cards'
import { deckWrites } from '@/data/decks'
import { rateCard, rateCardChange, resetDeckReviews, resetDeckReviewsChange } from '@/data/reviews'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const T0 = '2026-12-18T09:00:00.000Z'
const T1 = '2026-12-18T10:00:00.000Z'
const T2 = '2026-12-18T11:00:00.000Z'

let db
let changes

async function openDevice() {
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  changes = createChanges(db)
}

async function addDeck(member_id = MEMBER) {
  const made = await deckWrites.createChange(db, member_id, {})
  await changes.run(deckWrites.create, made)
  return made.args.id
}

async function addCard(deck_id, member_id = MEMBER) {
  const card = { deck_id, after: null, before: null }
  const made = await newCardChange(db, member_id, card)
  await changes.run(cardWrites.create, made)
  return made.args.id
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
  const change = rateCardChange(member_id, rating(card_id, at, reps))
  return changes.run(rateCard, change)
}

function reset(deck_id, member_id = MEMBER) {
  const change = resetDeckReviewsChange(member_id, deck_id)
  return changes.run(resetDeckReviews, change)
}

function reviewRows() {
  return db.query('select * from reviews order by card_id')
}

function logRows() {
  return db.query('select * from review_logs order by review')
}

async function reviewRow(card_id) {
  const [row] = await db.query('select * from reviews where card_id = ?', [card_id])
  return row
}

function deviceRegistry() {
  const registry = createWriteRegistry()
  registry.register(deviceWrites)
  return registry
}

async function replay(entries) {
  const registry = deviceRegistry()

  for (const entry of entries) {
    const { write } = registry.find(entry.write_name, entry.format)
    await db.transaction((tx) => write.apply(tx, entry.args, entry.member_id))
  }
}

function pulled(seq, write_name, args) {
  return { seq, change_id: newChangeId(), write_name, format: 1, args, recorded_at: T2 }
}

beforeEach(async () => {
  pullChangesMock.mockReset()
  await openDevice()
})

afterEach(async () => {
  await db.close()
})

describe('rating a card', () => {
  test('stores the schedule and one log row for the member and logs the change', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    const change = rateCardChange(MEMBER, rating(card_id, T1, 1))

    const result = await changes.run(rateCard, change)

    expect(result.tables).toEqual(['reviews', 'review_logs'])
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
      id: change.args.log_id,
      card_id,
      member_id: MEMBER,
      review: T1,
      created_at: T1,
      session_id: 'session-1',
      rating: 3,
      think_ms: 1200,
      help_used: 0
    })
    expect(await unsentIds(changes, MEMBER)).toContain(change.change_id)
  })

  test('a missing card or another member card stores nothing and is still logged', async () => {
    const their_deck = await addDeck(OTHER)
    const theirs = await addCard(their_deck, OTHER)

    const missing = await rate('missing', T1, 1)
    const foreign = await rate(theirs, T1, 1)

    expect(missing).toMatchObject({ tables: [], logged: true })
    expect(foreign).toMatchObject({ tables: [], logged: true })
    expect(await reviewRows()).toEqual([])
    expect(await logRows()).toEqual([])
  })

  test('mints a fresh UUIDv7 log id for every rating', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)

    const first = rateCardChange(MEMBER, rating(card_id, T1, 1))
    const second = rateCardChange(MEMBER, rating(card_id, T1, 1))

    expect(first.args.log_id[14]).toBe('7')
    expect(second.args.log_id[14]).toBe('7')
    expect(first.args.log_id).not.toBe(second.args.log_id)
  })

  test('a second change at the same review time keeps one log row and reports nothing', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    await rate(card_id, T1, 1)

    const again = await rate(card_id, T1, 2)

    expect(again).toMatchObject({ tables: [], logged: true })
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

    const older = await rate(card_id, T1, 1)

    expect(older.tables).toEqual(['review_logs'])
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

    const result = await reset(deck_id)

    expect(result.tables).toEqual(['review_logs', 'reviews'])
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

    const result = await reset(deck_id)

    expect(result.tables).toEqual(['review_logs'])
    expect(await logRows()).toEqual([])
  })

  test('a deleted deck resets nothing and is still logged', async () => {
    const deck_id = await addDeck()
    await changes.run(deckWrites.delete, deckWrites.deleteChange(MEMBER, deck_id))

    const result = await reset(deck_id)

    expect(result).toMatchObject({ tables: [], logged: true })
  })
})

describe('replaying the log', () => {
  test('rate, reset, rate replayed on an empty review set keeps the last rating only', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    await rate(card_id, T1, 1)
    await reset(deck_id)
    await rate(card_id, T2, 2)
    const entries = await changes.readUnsent(MEMBER)
    const review_writes = ['rate_card', 'reset_deck_reviews']
    const review_entries = entries.filter((entry) => review_writes.includes(entry.write_name))
    await db.exec('delete from review_logs')
    await db.exec('delete from reviews')

    await replay(review_entries)

    expect(await reviewRows()).toEqual([expect.objectContaining({ card_id, last_review: T2 })])
    const logs = await logRows()
    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({ review: T2 })
  })

  test('pulled ratings and a reset apply and an unsent newer rating replays on top', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    await rate(card_id, T2, 2)
    const early = rateCardChange(MEMBER, rating(card_id, T0, 1))
    const later = rateCardChange(MEMBER, rating(card_id, T1, 1))
    const cleared = resetDeckReviewsChange(MEMBER, deck_id)
    const entries = [
      pulled(1, 'rate_card', early.args),
      pulled(2, 'reset_deck_reviews', cleared.args),
      pulled(3, 'rate_card', later.args)
    ]
    pullChangesMock.mockResolvedValueOnce({ entries, has_more: false })

    await changes.pull(MEMBER, deviceRegistry(), () => true)

    expect(await reviewRow(card_id)).toMatchObject({ last_review: T2, reps: 2 })
    const logs = await logRows()
    expect(logs.map((row) => row.review)).toEqual([T1, T2])
    expect(logs[0].id).toBe(later.args.log_id)
  })
})

describe('registering writes', () => {
  test('the device writes find rating and resetting at format 1', () => {
    const registry = deviceRegistry()

    const found = ['rate_card', 'reset_deck_reviews'].map((name) => registry.find(name, 1).status)

    expect(found).toEqual(['found', 'found'])
  })
})
