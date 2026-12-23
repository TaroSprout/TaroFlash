import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('@/stores/member', async () => {
  const { reactive } = await import('vue')
  return { useMemberStore: () => reactive({ id: 'member-a' }) }
})

import { useDeckCards } from '@/composables/data'
import { devicePlugin, openTestDevice, seedCard, seedDeck } from '@tests/helpers/device-engine.js'
import { fakeSync } from '@tests/helpers/fake-sync.js'
import { pulledEntry, sentLog } from '@tests/helpers/pulled-entry.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const REVIEWED = '2026-12-18T09:00:00.000Z'
const DUE = '2026-12-20T09:00:00.000Z'

let db
let handle
let device
let sync
let mounted

const sendMock = vi.fn()
const pullMock = vi.fn()

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }) => ({ change_id })))
}

function pullPage(entries) {
  const log = sentLog(sendMock)
  pullMock.mockImplementationOnce(async () => ({ entries: log(entries), has_more: false }))
  return sync.follow(MEMBER)
}

function mount(deck_id) {
  const plugin = devicePlugin(() => handle)
  mounted = withSetup(() => useDeckCards(deck_id), { plugins: [plugin] })
  return mounted.result
}

function addDeck() {
  return seedDeck(device, MEMBER)
}

function addCard(deck_id, place = {}) {
  return seedCard(device, MEMBER, deck_id, place)
}

function rating(card_id) {
  const due = new Date(DUE)
  const state = { due, stability: 2, difficulty: 5, scheduled_days: 2, state: 2 }
  const card = { ...state, elapsed_days: 0, reps: 1, lapses: 0 }
  const log = { ...state, rating: 3 }
  return { card_id, reviewed_at: new Date(REVIEWED), session_id: null, card, log }
}

function rate(card_id) {
  return handle.writes.rateCard(MEMBER, rating(card_id))
}

function pulledRating(card_id) {
  const { card, log } = rating(card_id)
  const args = {
    card_id,
    log_id: '0193b3a0-0000-7000-8000-0000000000b1',
    reviewed_at: REVIEWED,
    session_id: null,
    card: { ...card, due: DUE },
    log: { ...log, due: DUE }
  }
  return pulledEntry({ write_name: 'rate_card', args })
}

function reviewStates(list) {
  return list.map((card) => ('review' in card ? card.review.due : 'unrated'))
}

function ids(list) {
  return list.map((card) => card.id)
}

beforeEach(async () => {
  sendMock.mockReset()
  sendMock.mockImplementation(echo)
  pullMock.mockReset()
  pullMock.mockResolvedValue({ entries: [], has_more: false })
  sync = fakeSync({ send: sendMock, pull: pullMock })
  const opened = await openTestDevice({ sync: sync.spec })
  db = opened.db
  handle = opened.handle
  device = { db, engine: handle }
})

afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  handle.close()
  await db.close()
})

describe('useDeckCards', () => {
  test('lists that deck cards in card order, with a card placed between two landing between them', async () => {
    const deck_id = await addDeck()
    const other_deck = await addDeck()
    const first = await addCard(deck_id)
    const last = await addCard(deck_id)
    await addCard(other_deck)
    const middle = await addCard(deck_id, { after: first, before: last })

    const { data } = mount(deck_id)
    await flushPromises()

    expect(ids(data.value)).toEqual([first, middle, last])
  })

  test('follows a create, an edit and a delete without remounting', async () => {
    const deck_id = await addDeck()
    const kept = await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()

    const added = await addCard(deck_id, { before: kept })
    await flushPromises()
    expect(ids(data.value)).toEqual([added, kept])

    await handle.writes.editCard(MEMBER, { id: kept, fields: { front_text: 'Edited' } })
    await flushPromises()
    expect(data.value[1]).toMatchObject({ id: kept, front_text: 'Edited' })

    await handle.writes.deleteCard(MEMBER, { id: added })
    await flushPromises()
    expect(ids(data.value)).toEqual([kept])
  })

  test('deleting the deck empties it', async () => {
    const deck_id = await addDeck()
    await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()

    await handle.writes.deleteDeck(MEMBER, { id: deck_id })
    await flushPromises()

    expect(data.value).toEqual([])
  })

  test('a deck delete pulled from the server empties it', async () => {
    const deck_id = await addDeck()
    await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()
    const removal = pulledEntry({ seq: 1, write_name: 'delete_deck', args: { id: deck_id } })

    await pullPage([removal])
    await flushPromises()

    expect(data.value).toEqual([])
  })

  test('picks up a card pulled from the server', async () => {
    const deck_id = await addDeck()
    const { data } = mount(deck_id)
    await flushPromises()
    const args = {
      id: '0193b3a0-0000-7000-8000-0000000000a1',
      created_at: '2026-12-19T00:00:00.000Z',
      fields: { deck_id, rank: 'a0' }
    }
    const entry = {
      seq: 1,
      change_id: crypto.randomUUID(),
      write_name: 'create_card',
      format: 1,
      args,
      recorded_at: '2026-12-19T00:00:00Z'
    }

    await pullPage([entry])
    await flushPromises()

    expect(ids(data.value)).toEqual([args.id])
  })

  test('editing the deck does not re-run it', async () => {
    const deck_id = await addDeck()
    await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()
    const before = data.value
    const reads = vi.spyOn(db, 'values')

    await handle.writes.editDeck(MEMBER, { id: deck_id, fields: { title: 'New' } })
    await flushPromises()

    const card_reads = reads.mock.calls.filter(([sql]) => sql.includes('from "cards"'))
    expect(card_reads).toEqual([])
    expect(data.value).toBe(before)
  })
})

describe('card shape', () => {
  test('leaves out empty fields and keeps blank text', async () => {
    const deck_id = await addDeck()
    const id = await addCard(deck_id, { front_text: '' })
    const { data } = mount(deck_id)
    await flushPromises()

    expect(data.value).toStrictEqual([
      {
        id,
        deck_id,
        member_id: MEMBER,
        front_text: '',
        rank: 'a0',
        created_at: expect.any(String)
      }
    ])
  })

  test('leaves out the empty fields of a review and keeps its zeros', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    const sql =
      'insert into reviews (card_id, member_id, created_at, due, lapses) values (?, ?, ?, ?, ?)'
    await db.exec(sql, [card_id, MEMBER, REVIEWED, DUE, 0])
    const { data } = mount(deck_id)
    await flushPromises()

    const stored = { card_id, member_id: MEMBER, created_at: REVIEWED, due: DUE, lapses: 0 }
    expect(data.value[0].review).toStrictEqual({ ...stored, state: 2 })
  })
})

describe('review', () => {
  test('is the stored review state, and left out for a card never rated, in card order', async () => {
    const deck_id = await addDeck()
    const first = await addCard(deck_id)
    const second = await addCard(deck_id)
    await rate(second)

    const { data } = mount(deck_id)
    await flushPromises()

    expect(ids(data.value)).toEqual([first, second])
    expect(data.value[0]).not.toHaveProperty('review')
    expect(data.value[1].review).toMatchObject({
      card_id: second,
      due: DUE,
      last_review: REVIEWED,
      stability: 2,
      reps: 1
    })
  })

  test('follows a rating and a deck reset without remounting', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()

    await rate(card_id)
    await flushPromises()
    expect(reviewStates(data.value)).toEqual([DUE])

    await handle.writes.resetDeckReviews(MEMBER, { deck_id })
    await flushPromises()
    expect(reviewStates(data.value)).toEqual(['unrated'])
  })

  test('picks up a rating pulled from the server', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    const { data } = mount(deck_id)
    await flushPromises()

    await pullPage([pulledRating(card_id)])
    await flushPromises()

    expect(reviewStates(data.value)).toEqual([DUE])
  })

  test('another member cards and reviews never appear', async () => {
    const deck_id = await addDeck()
    const card_id = await addCard(deck_id)
    const their_deck = await seedDeck(device, OTHER)
    await seedCard(device, OTHER, their_deck)
    const sql = 'insert into reviews (card_id, member_id, created_at, due) values (?, ?, ?, ?)'
    await db.exec(sql, [card_id, OTHER, REVIEWED, DUE])

    const mine = mount(deck_id)
    await flushPromises()
    expect(reviewStates(mine.data.value)).toEqual(['unrated'])
    mounted.unmount()

    const theirs = mount(their_deck)
    await flushPromises()
    expect(theirs.data.value).toEqual([])
  })
})
