import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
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
import { seedCardHistory } from '@tests/helpers/study-rows.js'
import { pendingEntries, unsentEntries } from '@tests/helpers/unsent-changes.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const T1 = '2026-12-18T10:00:00.000Z'
const T2 = '2026-12-18T11:00:00.000Z'
const T3 = '2026-12-18T12:00:00.000Z'

let device_a
let device_b
let server

async function openDevice(path) {
  const device = await openDeviceEngine(path)
  const state = {
    member: null,
    held: false,
    pull_held: false,
    page_limit: null,
    during: null,
    sends: 0
  }

  device.sync = startFakeSync(device.engine, {
    send: (batch) => {
      state.sends += 1
      if (state.held) return Promise.reject(new Error('held'))
      return server.send(state.member)(batch)
    },
    pull: async (after, limit) => {
      if (state.pull_held) throw new Error('pull held')
      const during = state.during
      state.during = null
      await during?.()
      return server.pull(state.member)(after, state.page_limit ?? limit)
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
  device.sendOnly = async (member_id = MEMBER) => {
    state.pull_held = true
    await device.pass(member_id)
    state.pull_held = false
  }
  device.pullPaged = async (page_limit, between, member_id = MEMBER) => {
    state.page_limit = page_limit
    state.during = () => (state.during = between)
    await device.pass(member_id)
    state.page_limit = null
  }
  device.sends = () => state.sends
  device.close = async () => {
    device.sync.stop()
    await device.db.close()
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

function recordRound(device, session_id, cleared) {
  return device.engine.writes.recordRound(MEMBER, { session_id, target: 40, score: 52.5, cleared })
}

async function playRound(device, cleared) {
  const { session_id } = await device.engine.writes.startSession(MEMBER, {})
  await recordRound(device, session_id, cleared)
  return session_id
}

async function catchUp() {
  await sync(device_a, device_b)
  await sync(device_b, device_a)
}

function chooseMoon(device, session_id) {
  return device.engine.writes.chooseMoon(MEMBER, { session_id, moon: 'full_moon' })
}

beforeEach(async () => {
  server = createChangeServer()
  device_a = await openDevice()
  device_b = await openDevice()
})

afterEach(async () => {
  vi.useRealTimers()
  await device_a.close()
  await device_b.close()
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

    const held = await unsentEntries(device_a.db, MEMBER)
    expect(held.map((entry) => entry.change_id)[0]).toBe(first.change_id)
    expect(held).toHaveLength(2)

    server.setOffline(false)
    await sync(device_a, device_b)

    expect(await unsentEntries(device_a.db, MEMBER)).toEqual([])
    expect(await pendingEntries(device_a.db, MEMBER)).toEqual([])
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

  test('a card moved on both devices ends where the later-sent move put it on both', async () => {
    const deck_from_a = await seedDeck(device_a, MEMBER)
    const deck_from_b = await seedDeck(device_a, MEMBER)
    const { card_id } = await sharedCard()
    const last = { id: card_id, after: null, before: null }

    await device_b.engine.writes.moveCard(MEMBER, { ...last, deck_id: deck_from_b })
    await device_b.pass(MEMBER)
    await device_a.pullWhile(() =>
      device_a.engine.writes.moveCard(MEMBER, { ...last, deck_id: deck_from_a })
    )
    await sync(device_a, device_b)

    const cards = await bothDevices('cards', 'id')
    expect(cards).toEqual([expect.objectContaining({ id: card_id, deck_id: deck_from_a })])
    const moves = server.entries(MEMBER).filter((entry) => entry.write_name === 'move_card')
    expect(moves.map((entry) => entry.args.deck_id)).toEqual([deck_from_b, deck_from_a])
  })

  test('an unsent move into an unsent deck keeps the card and its history through a pull', async () => {
    const { deck_id, card_id } = await sharedCard()
    await seedCardHistory(device_a.db, card_id, 'moved')
    const before = await reviewState(device_a)

    await device_b.engine.writes.editDeck(MEMBER, { id: deck_id, fields: { title: 'Edit' } })
    await device_b.pass(MEMBER)
    let new_deck
    await device_a.pullWhile(async () => {
      new_deck = await seedDeck(device_a, MEMBER)
      const move = { id: card_id, deck_id: new_deck, after: null, before: null }
      await device_a.engine.writes.moveCard(MEMBER, move)
    })

    expect(await rowsOf(device_a, 'cards', 'id')).toEqual([
      expect.objectContaining({ id: card_id, deck_id: new_deck })
    ])
    expect(await reviewState(device_a)).toEqual(before)
    expect(await rowsOf(device_a, 'card_mods', 'id')).toHaveLength(1)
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

  test('a card deleted but unsent stays gone with its review, review logs and mods through a pull, and the second device matches after the send', async () => {
    const { card_id } = await sharedCard()
    await seedCardHistory(device_a.db, card_id, 'shared')
    await seedCardHistory(device_b.db, card_id, 'shared')

    await device_b.engine.writes.editCard(MEMBER, { id: card_id, fields: { front_text: 'edit' } })
    await device_b.pass(MEMBER)
    await device_a.pullWhile(() => device_a.engine.writes.deleteCard(MEMBER, { id: card_id }))

    for (const table of ['cards', 'reviews', 'review_logs', 'card_mods']) {
      expect(await rowsOf(device_a, table, 'rowid')).toEqual([])
    }

    await sync(device_a, device_b)

    for (const table of ['cards', 'reviews', 'review_logs', 'card_mods']) {
      expect(await bothDevices(table, 'rowid')).toEqual([])
    }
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

describe('a change sent before its pull', () => {
  async function climbToStageThree() {
    for (const cleared of [true, true]) {
      const { session_id } = await device_a.engine.writes.startSession(MEMBER, {})
      await recordRound(device_a, session_id, cleared)
    }
    await sync(device_a, device_b)
  }

  async function roundsCrossInFlight() {
    await climbToStageThree()
    await playRound(device_b, true)
    await device_b.pass(MEMBER)
    await playRound(device_a, false)
    await device_a.sendOnly()
  }

  test('a cleared and a failed round crossing in flight leave one run stage and tier on both', async () => {
    await roundsCrossInFlight()
    await catchUp()

    const runs = await bothDevices('runs', 'member_id')
    expect(runs).toEqual([expect.objectContaining({ stage: 1, tier: 0 })])
  })

  test('each session records the same round stage on both devices', async () => {
    await roundsCrossInFlight()
    await catchUp()

    const sessions = await bothDevices('study_sessions', 'id')
    expect(sessions.filter((session) => session.round_stage === null)).toEqual([])
  })

  test('nothing is left pending on either device after catching up', async () => {
    await roundsCrossInFlight()
    await catchUp()

    expect(await pendingEntries(device_a.db, MEMBER)).toEqual([])
    expect(await pendingEntries(device_b.db, MEMBER)).toEqual([])
  })

  test('a sent rating stays in place while an earlier rating is pulled under it', async () => {
    const { card_id } = await sharedCard()
    await device_b.engine.writes.rateCard(MEMBER, rating(card_id, T1, 1))
    await device_b.pass(MEMBER)
    await device_a.engine.writes.rateCard(MEMBER, rating(card_id, T2, 2))
    await device_a.sendOnly()

    let between
    await device_a.pullPaged(1, async () => ([between] = await reviewState(device_a)))

    expect(between).toEqual([expect.objectContaining({ card_id, last_review: T2, reps: 2 })])
    const [reviews] = await reviewState(device_a)
    expect(reviews).toEqual([expect.objectContaining({ card_id, last_review: T2, reps: 2 })])
  })

  test('a rating sent and pulled back keeps one log row', async () => {
    const { card_id } = await sharedCard()

    await device_a.engine.writes.rateCard(MEMBER, rating(card_id, T1, 1))
    await device_a.pass(MEMBER)

    const [, logs] = await reviewState(device_a)
    expect(logs.filter((log) => log.card_id === card_id)).toHaveLength(1)
  })

  test('a stored change is not sent again while its pull is held', async () => {
    await playRound(device_a, true)
    await device_a.sendOnly()
    const stored = server.entries(MEMBER).length
    const sends = device_a.sends()

    await device_a.sendOnly()

    expect(device_a.sends()).toBe(sends)
    expect(server.entries(MEMBER)).toHaveLength(stored)
  })

  test('a reload between the send and the pull still converges', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'two-devices-'))
    const path = join(dir, 'device-a.db')
    await device_a.close()
    device_a = await openDevice(path)

    await roundsCrossInFlight()
    await device_a.close()
    device_a = await openDevice(path)
    await catchUp()

    await bothDevices('runs', 'member_id')
    await bothDevices('study_sessions', 'id')
    expect(await reviewState(device_b)).toEqual(await reviewState(device_a))
    rmSync(dir, { recursive: true, force: true })
  })
})

describe('a moon chosen on one device', () => {
  async function clearBoss() {
    await playRound(device_a, true)
    await playRound(device_a, true)
    return playRound(device_a, true)
  }

  test('reaches the second device on the session and the run', async () => {
    const session_id = await clearBoss()

    await chooseMoon(device_a, session_id)
    await sync(device_a, device_b)

    const sessions = await bothDevices('study_sessions', 'id')
    expect(sessions).toContainEqual(
      expect.objectContaining({ id: session_id, chosen_moon: 'full_moon' })
    )
    const [run] = await bothDevices('runs', 'member_id')
    expect(JSON.parse(run.moons)).toEqual(['full_moon'])
    expect(server.entries(MEMBER).at(-1).write_name).toBe('choose_moon')
    expect(await pendingEntries(device_a.db, MEMBER)).toEqual([])
    expect(await pendingEntries(device_b.db, MEMBER)).toEqual([])
  })

  test('is dropped on both devices once a later round is pulled under it', async () => {
    const session_id = await clearBoss()
    await sync(device_a, device_b)

    await playRound(device_b, true)
    await device_b.pass(MEMBER)
    await chooseMoon(device_a, session_id)
    await device_a.sendOnly()
    await catchUp()

    const sessions = await bothDevices('study_sessions', 'id')
    expect(sessions).toContainEqual(expect.objectContaining({ id: session_id, chosen_moon: null }))
    const [run] = await bothDevices('runs', 'member_id')
    expect(JSON.parse(run.moons)).toEqual([])
    expect(await pendingEntries(device_a.db, MEMBER)).toEqual([])
    expect(await pendingEntries(device_b.db, MEMBER)).toEqual([])
  })

  test('a boss clear after rounds from a device with a fast clock still takes a choice', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(T3))
    await playRound(device_a, true)
    await playRound(device_a, true)
    await sync(device_a, device_b)

    vi.setSystemTime(new Date(T1))
    const session_id = await playRound(device_b, true)
    await chooseMoon(device_b, session_id)
    await catchUp()

    const sessions = await bothDevices('study_sessions', 'id')
    expect(sessions).toContainEqual(
      expect.objectContaining({ id: session_id, chosen_moon: 'full_moon' })
    )
    const [run] = await bothDevices('runs', 'member_id')
    expect(JSON.parse(run.moons)).toEqual(['full_moon'])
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
