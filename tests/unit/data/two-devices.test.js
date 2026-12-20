import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { readUnsent } from '@/sync/unsent'
import { createChangeServer } from '@tests/helpers/change-server.js'
import {
  createdId,
  loggedEntry,
  openDeviceEngine,
  placeCard,
  seedCard,
  seedDeck
} from '@tests/helpers/device-engine.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const T1 = '2026-12-18T10:00:00.000Z'
const T2 = '2026-12-18T11:00:00.000Z'
const T3 = '2026-12-18T12:00:00.000Z'

let device_a
let device_b
let server

async function openDevice() {
  const device = await openDeviceEngine()
  const state = { member: null, held: false, during: null }

  device.sync = startFakeSync(device.engine, {
    send: (batch) => {
      if (state.held) return Promise.reject(new Error('held'))
      return server.send(state.member)(batch)
    },
    pull: async (after, limit) => {
      const during = state.during
      state.during = null
      await during?.()
      return server.pull(state.member)(after, limit)
    },
    member: () => state.member
  })
  device.pass = (member_id) => {
    state.member = member_id
    return device.sync.pass()
  }
  device.pullWhile = async (during, member_id = MEMBER) => {
    state.held = true
    state.during = during
    await device.pass(member_id)
    state.held = false
  }

  return device
}

async function sharedCard() {
  const deck_id = await seedDeck(device_a, MEMBER)
  const card_id = await seedCard(device_a, MEMBER, deck_id)
  await sync(device_a, device_b)
  return { deck_id, card_id }
}

async function bothDevices(table, order) {
  const on_a = await rowsOf(device_a, table, order)
  expect(await rowsOf(device_b, table, order)).toEqual(on_a)
  return on_a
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

  test('a title edited on both devices ends as the later-sent edit on both', async () => {
    const deck_id = await seedDeck(device_a, MEMBER, { title: 'Start' })
    await sync(device_a, device_b)

    await device_b.engine.writes.editDeck(MEMBER, { id: deck_id, fields: { title: 'From B' } })
    await device_b.pass(MEMBER)
    await device_a.pullWhile(() =>
      device_a.engine.writes.editDeck(MEMBER, { id: deck_id, fields: { title: 'From A' } })
    )
    await sync(device_a, device_b)

    const decks = await bothDevices('decks', 'id')
    expect(decks).toEqual([expect.objectContaining({ id: deck_id, title: 'From A' })])
  })

  test('edits to different fields of one card both land on both devices', async () => {
    const { card_id } = await sharedCard()

    await device_b.engine.writes.editCard(MEMBER, { id: card_id, fields: { front_text: 'front' } })
    await device_b.pass(MEMBER)
    await device_a.pullWhile(() =>
      device_a.engine.writes.editCard(MEMBER, { id: card_id, fields: { back_text: 'back' } })
    )
    await sync(device_a, device_b)

    const cards = await bothDevices('cards', 'id')
    expect(cards).toEqual([expect.objectContaining({ front_text: 'front', back_text: 'back' })])
  })

  test('a card made in a deck the other device deleted is dropped on both, and still sent', async () => {
    const deck_id = await seedDeck(device_a, MEMBER)
    await sync(device_a, device_b)

    await device_b.engine.writes.deleteDeck(MEMBER, { id: deck_id })
    await device_b.pass(MEMBER)
    await device_a.pullWhile(() => placeCard(device_a.engine, MEMBER, deck_id))

    expect(await rowsOf(device_a, 'decks', 'id')).toEqual([])
    expect(await rowsOf(device_a, 'cards', 'id')).toEqual([])

    await sync(device_a, device_b)

    expect(await bothDevices('decks', 'id')).toEqual([])
    expect(await bothDevices('cards', 'id')).toEqual([])
    expect(server.entries(MEMBER).at(-1).write_name).toBe('create_card')
  })

  test('a deck deleted but unsent stays gone, with its cards, when an earlier card edit arrives', async () => {
    const { deck_id, card_id } = await sharedCard()

    await device_b.engine.writes.editCard(MEMBER, { id: card_id, fields: { front_text: 'edit' } })
    await device_b.pass(MEMBER)
    await device_a.pullWhile(() => device_a.engine.writes.deleteDeck(MEMBER, { id: deck_id }))

    expect(await rowsOf(device_a, 'decks', 'id')).toEqual([])
    expect(await rowsOf(device_a, 'cards', 'id')).toEqual([])
  })

  test('an unsent rating pulled over keeps one log and schedules from the latest review', async () => {
    const { card_id } = await sharedCard()

    await device_b.engine.writes.rateCard(MEMBER, rating(card_id, T1, 1))
    await device_b.pass(MEMBER)
    await device_a.pullWhile(() => device_a.engine.writes.rateCard(MEMBER, rating(card_id, T2, 2)))

    const [reviews, logs] = await reviewState(device_a)
    expect(logs.filter((log) => log.review === T2)).toHaveLength(1)
    expect(logs).toHaveLength(2)
    expect(reviews).toEqual([expect.objectContaining({ card_id, last_review: T2, reps: 2 })])

    await sync(device_a, device_b)

    expect(await reviewState(device_b)).toEqual(await reviewState(device_a))
  })

  test('a reset ordered before an unsent rating keeps the rating on both devices', async () => {
    const { deck_id, card_id } = await sharedCard()
    await device_a.engine.writes.rateCard(MEMBER, rating(card_id, T1, 1))
    await sync(device_a, device_b)

    await device_b.engine.writes.resetDeckReviews(MEMBER, { deck_id })
    await device_b.pass(MEMBER)
    await device_a.pullWhile(() => device_a.engine.writes.rateCard(MEMBER, rating(card_id, T2, 2)))
    await sync(device_a, device_b)

    expect(await reviewState(device_b)).toEqual(await reviewState(device_a))
    const [reviews, logs] = await reviewState(device_a)
    expect(reviews).toEqual([expect.objectContaining({ card_id, last_review: T2, reps: 2 })])
    expect(logs).toEqual([expect.objectContaining({ review: T2 })])
  })

  test('a rating made after pulling a reset survives the next pull', async () => {
    const { deck_id, card_id } = await sharedCard()
    await device_a.engine.writes.rateCard(MEMBER, rating(card_id, T1, 1))
    await sync(device_a, device_b)

    await device_b.engine.writes.resetDeckReviews(MEMBER, { deck_id })
    await sync(device_b, device_a)
    await device_a.engine.writes.rateCard(MEMBER, rating(card_id, T3, 3))
    await sync(device_a, device_b)

    expect(await reviewState(device_b)).toEqual(await reviewState(device_a))
    const [reviews] = await reviewState(device_a)
    expect(reviews).toEqual([expect.objectContaining({ card_id, last_review: T3, reps: 3 })])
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
