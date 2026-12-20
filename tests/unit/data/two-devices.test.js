import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { readUnsent } from '@/sync/unsent'
import { createChangeServer } from '@tests/helpers/change-server.js'
import { createdId, loggedEntry, openDeviceEngine } from '@tests/helpers/device-engine.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const T1 = '2026-12-18T10:00:00.000Z'
const T2 = '2026-12-18T11:00:00.000Z'

let device_a
let device_b
let server

async function openDevice() {
  const device = await openDeviceEngine()
  const state = { member: null }

  device.sync = startFakeSync(device.engine, {
    send: (batch) => server.send(state.member)(batch),
    pull: (after, limit) => server.pull(state.member)(after, limit),
    member: () => state.member
  })
  device.pass = (member_id) => {
    state.member = member_id
    return device.sync.pass()
  }

  return device
}

async function sync(from, to, member_id = MEMBER) {
  await from.pass(member_id)
  await to.pass(member_id)
}

function rowsOf(device, table, order) {
  return device.db.query(`select * from ${table} order by ${order}`)
}

function reviewState(device) {
  return Promise.all([
    device.db.query('select * from reviews order by card_id'),
    device.db.query('select * from review_logs order by id')
  ])
}

function rating(card_id, at, reps) {
  const due = new Date(at)
  return {
    card_id,
    reviewed_at: new Date(at),
    session_id: null,
    card: {
      due,
      stability: reps,
      difficulty: 5,
      elapsed_days: 0,
      scheduled_days: reps,
      reps,
      lapses: 0,
      state: 2
    },
    log: { rating: 3, state: 2, due, stability: reps, difficulty: 5, scheduled_days: reps }
  }
}

beforeEach(async () => {
  server = createChangeServer()
  device_a = await openDevice()
  device_b = await openDevice()
})

afterEach(async () => {
  device_a.sync.stop()
  device_b.sync.stop()
  await device_a.db.close()
  await device_b.db.close()
})

describe('two devices for one member', () => {
  test('a deck create, edit and delete land identically on the second device', async () => {
    const writes = device_a.engine.writes
    await writes.createDeck(MEMBER, { title: 'Kept' })
    const kept = await createdId(device_a, MEMBER)
    await writes.createDeck(MEMBER, { title: 'Gone' })
    const gone = await createdId(device_a, MEMBER)

    await sync(device_a, device_b)
    expect(await rowsOf(device_b, 'decks', 'id')).toEqual(await rowsOf(device_a, 'decks', 'id'))

    await writes.editDeck(MEMBER, { id: kept, fields: { title: 'Renamed' } })
    await writes.deleteDeck(MEMBER, { id: gone })
    await sync(device_a, device_b)

    const landed = await rowsOf(device_b, 'decks', 'id')
    expect(landed).toEqual(await rowsOf(device_a, 'decks', 'id'))
    expect(landed).toEqual([expect.objectContaining({ id: kept, title: 'Renamed' })])
  })

  test('cards placed at the end and between two cards land in the same order on the second device', async () => {
    const writes = device_a.engine.writes
    await writes.createDeck(MEMBER, {})
    const deck_id = await createdId(device_a, MEMBER)
    await writes.createCard(MEMBER, { deck_id, after: null, before: null })
    const first = await createdId(device_a, MEMBER)
    await writes.createCard(MEMBER, { deck_id, after: null, before: null })
    const last = await createdId(device_a, MEMBER)
    await writes.createCard(MEMBER, { deck_id, after: first, before: last })

    await sync(device_a, device_b)

    expect(await rowsOf(device_b, 'cards', 'rank')).toEqual(await rowsOf(device_a, 'cards', 'rank'))
    expect(await rowsOf(device_b, 'cards', 'rank')).toHaveLength(3)
  })

  test('a rating and a reset give the second device the same review state', async () => {
    const writes = device_a.engine.writes
    await writes.createDeck(MEMBER, {})
    const deck_id = await createdId(device_a, MEMBER)
    const card = { deck_id, after: null, before: null }
    await writes.createCard(MEMBER, card)
    const card_id = await createdId(device_a, MEMBER)

    await writes.rateCard(MEMBER, rating(card_id, T1, 1))
    await sync(device_a, device_b)
    const [rated_reviews, rated_logs] = await reviewState(device_b)
    expect(rated_reviews).toHaveLength(1)
    expect(rated_logs).toHaveLength(1)
    expect(await reviewState(device_b)).toEqual(await reviewState(device_a))

    await writes.resetDeckReviews(MEMBER, { deck_id })
    await writes.rateCard(MEMBER, rating(card_id, T2, 2))
    await sync(device_a, device_b)

    expect(await reviewState(device_b)).toEqual(await reviewState(device_a))
    const [reviews] = await reviewState(device_b)
    expect(reviews).toEqual([expect.objectContaining({ card_id, last_review: T2, reps: 2 })])
  })

  test('changes made while sends fail stay unsent, then send on reconnect and reach the second device', async () => {
    const writes = device_a.engine.writes
    server.setOffline(true)

    await writes.createDeck(MEMBER, { title: 'Offline one' })
    const first = await loggedEntry(device_a, MEMBER)
    await writes.createDeck(MEMBER, { title: 'Offline two' })
    await device_a.pass(MEMBER)

    const held = await readUnsent(device_a.db, MEMBER)
    expect(held.map((entry) => entry.change_id)[0]).toBe(first.change_id)
    expect(held).toHaveLength(2)

    server.setOffline(false)
    await sync(device_a, device_b)

    expect(await readUnsent(device_a.db, MEMBER)).toEqual([])
    const titles = (await rowsOf(device_b, 'decks', 'id')).map((deck) => deck.title).sort()
    expect(titles).toEqual(['Offline one', 'Offline two'])
  })
})

describe('a second member on the same device', () => {
  test('a deck made for the new member reaches only that member on the other device', async () => {
    await device_a.engine.writes.createDeck(MEMBER, { title: 'Mine' })
    await device_a.engine.writes.createDeck(OTHER, { title: 'Theirs' })

    await sync(device_a, device_b, MEMBER)
    await sync(device_a, device_b, OTHER)

    const owners = (await rowsOf(device_b, 'decks', 'id'))
      .map((deck) => [deck.title, deck.member_id])
      .sort()
    expect(owners).toEqual([
      ['Mine', MEMBER],
      ['Theirs', OTHER]
    ])
    expect(server.entries(MEMBER)).toHaveLength(1)
    expect(server.entries(OTHER)).toHaveLength(1)
    expect(server.entries(OTHER)[0].args.fields).toMatchObject({ title: 'Theirs' })
  })
})
