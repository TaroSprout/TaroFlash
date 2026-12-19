import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { pullMember, sendBatch } from '@/sync'
import { loggedEntry, openDeviceEngine } from '@tests/helpers/device-engine.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const T1 = '2026-12-18T10:00:00.000Z'
const T2 = '2026-12-18T11:00:00.000Z'

let device_a
let device_b
let server

function createServer() {
  const logs = new Map()
  let offline = false

  function logFor(member_id) {
    if (!logs.has(member_id)) logs.set(member_id, [])
    return logs.get(member_id)
  }

  function append(member_id, batch) {
    const log = logFor(member_id)
    for (const change of batch) {
      if (log.some((entry) => entry.change_id === change.change_id)) continue
      log.push({ ...change, seq: log.length + 1 })
    }
    return batch.map(({ change_id }) => ({ change_id }))
  }

  return {
    setOffline: (value) => (offline = value),
    entries: (member_id) => logFor(member_id),
    send: (member_id) => async (batch) => {
      if (offline) throw new Error('offline')
      return append(member_id, batch)
    },
    pull: (member_id) => async (after, limit) => {
      const fresh = logFor(member_id).filter((entry) => entry.seq > after)
      return { entries: fresh.slice(0, limit), has_more: fresh.length > limit }
    }
  }
}

const current = () => true

function send(device, member_id = MEMBER) {
  return sendBatch(device.engine.sync, server.send(member_id))(member_id, current)
}

function pull(device, member_id = MEMBER) {
  return pullMember(device.engine.sync, server.pull(member_id))(member_id, current)
}

async function sync(from, to, member_id = MEMBER) {
  await send(from, member_id)
  await pull(to, member_id)
}

async function createdId(device, result, member_id = MEMBER) {
  const entry = await loggedEntry(device.engine, member_id, result.change_id)
  return entry.args.id
}

function decks(device) {
  return device.db.query('select * from decks order by id')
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
  server = createServer()
  device_a = await openDeviceEngine()
  device_b = await openDeviceEngine()
})

afterEach(async () => {
  await device_a.db.close()
  await device_b.db.close()
})

describe('two devices for one member', () => {
  test('a deck create, edit and delete land identically on the second device', async () => {
    const writes = device_a.engine.writes
    const kept = await createdId(device_a, await writes.createDeck(MEMBER, { title: 'Kept' }))
    const gone = await createdId(device_a, await writes.createDeck(MEMBER, { title: 'Gone' }))

    await sync(device_a, device_b)
    expect(await decks(device_b)).toEqual(await decks(device_a))

    await writes.editDeck(MEMBER, { id: kept, fields: { title: 'Renamed' } })
    await writes.deleteDeck(MEMBER, { id: gone })
    await sync(device_a, device_b)

    const landed = await decks(device_b)
    expect(landed).toEqual(await decks(device_a))
    expect(landed).toEqual([expect.objectContaining({ id: kept, title: 'Renamed' })])
  })

  test('a rating and a reset give the second device the same review state', async () => {
    const writes = device_a.engine.writes
    const deck_id = await createdId(device_a, await writes.createDeck(MEMBER, {}))
    const card = { deck_id, after: null, before: null }
    const card_id = await createdId(device_a, await writes.createCard(MEMBER, card))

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

    const first = await writes.createDeck(MEMBER, { title: 'Offline one' })
    await writes.createDeck(MEMBER, { title: 'Offline two' })
    await expect(send(device_a)).rejects.toThrow('offline')

    const held = await device_a.engine.sync.readUnsent(MEMBER)
    expect(held.map((entry) => entry.change_id)[0]).toBe(first.change_id)
    expect(held).toHaveLength(2)

    server.setOffline(false)
    await sync(device_a, device_b)

    expect(await device_a.engine.sync.readUnsent(MEMBER)).toEqual([])
    const titles = (await decks(device_b)).map((deck) => deck.title).sort()
    expect(titles).toEqual(['Offline one', 'Offline two'])
  })
})

describe('a second member on the same device', () => {
  test('a deck made for the new member reaches only that member on the other device', async () => {
    await device_a.engine.writes.createDeck(MEMBER, { title: 'Mine' })
    await device_a.engine.writes.createDeck(OTHER, { title: 'Theirs' })

    await sync(device_a, device_b, MEMBER)
    await sync(device_a, device_b, OTHER)

    const owners = (await decks(device_b)).map((deck) => [deck.title, deck.member_id]).sort()
    expect(owners).toEqual([
      ['Mine', MEMBER],
      ['Theirs', OTHER]
    ])
    expect(server.entries(MEMBER)).toHaveLength(1)
    expect(server.entries(OTHER)).toHaveLength(1)
    expect(server.entries(OTHER)[0].args.fields).toMatchObject({ title: 'Theirs' })
  })
})
