import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { signInAsTestUser } from '../setup.js'
import {
  fetchMemberDecks,
  fetchDeck,
  fetchMemberDeckCount,
  upsertDeck,
  deleteDeck,
  moveDeck
} from '@/api/decks/db'

let session
let displayName

beforeEach(async () => {
  session = await signInAsTestUser()
  displayName = `Contract Tester ${session.userId.slice(0, 8)}`
  const { error } = await session.client
    .from('members')
    .update({ display_name: displayName })
    .eq('id', session.userId)
  if (error) throw error
})

afterEach(async () => {
  await session?.cleanup()
  session = null
})

async function insertDeck(overrides = {}) {
  const { data, error } = await session.client
    .from('decks')
    .insert({ title: 'Test Deck', member_id: session.userId, ...overrides })
    .select()
    .single()
  if (error) throw error
  return { ...data, id: String(data.id) }
}

describe('fetchMemberDecks (contract)', () => {
  test('returns an empty array when the member has no decks', async () => {
    const decks = await fetchMemberDecks()
    expect(decks).toEqual([])
  })

  test('returns the member’s decks with member_display_name populated', async () => {
    const inserted = await insertDeck({ title: 'My Deck' })
    const decks = await fetchMemberDecks()
    expect(decks).toHaveLength(1)
    expect(decks[0]).toMatchObject({
      id: inserted.id,
      title: 'My Deck',
      member_display_name: displayName,
      member_id: session.userId
    })
  })

  test('exposes the stats columns the FE consumes', async () => {
    await insertDeck()
    const [deck] = await fetchMemberDecks()
    expect(deck).toHaveProperty('card_count')
    expect(deck).not.toHaveProperty('reviewed_today_count')
    expect(deck).not.toHaveProperty('new_reviewed_today_count')
  })
})

describe('fetchDeck (contract)', () => {
  test('returns the deck with member_display_name embedded into the row', async () => {
    const inserted = await insertDeck({ title: 'Solo Deck' })
    const deck = await fetchDeck(inserted.id)
    expect(deck).toMatchObject({
      id: inserted.id,
      title: 'Solo Deck',
      member_display_name: displayName
    })
  })

  test('rejects when the id does not match a visible deck', async () => {
    await expect(fetchDeck('-1')).rejects.toBeTruthy()
  })
})

describe('fetchMemberDeckCount (contract)', () => {
  test('counts only the current member’s decks', async () => {
    expect(await fetchMemberDeckCount()).toBe(0)
    await insertDeck()
    await insertDeck({ title: 'Second' })
    expect(await fetchMemberDeckCount()).toBe(2)
  })
})

describe('upsertDeck (contract)', () => {
  test('creates a new deck via save_deck and returns the resolved shape', async () => {
    const deck = await upsertDeck({ title: 'Brand New Deck' })

    expect(deck).toMatchObject({ title: 'Brand New Deck', member_id: session.userId })
    expect(deck).toHaveProperty('card_count')
    expect(deck).not.toHaveProperty('max_reviews_per_day')
  })

  test('updates an existing deck via save_deck', async () => {
    const created = await upsertDeck({ title: 'Original' })

    const updated = await upsertDeck({ id: created.id, title: 'Renamed' })

    expect(updated.id).toBe(created.id)
    expect(updated.title).toBe('Renamed')
  })
})

describe('moveDeck (contract)', () => {
  test('places a deck before its anchor', async () => {
    const first = await insertDeck({ title: 'First' })
    const second = await insertDeck({ title: 'Second' })

    await moveDeck({ deck_id: second.id, anchor_id: first.id, side: 'before' })

    const decks = await fetchMemberDecks()
    const in_order = decks.sort((a, b) => a.rank - b.rank).map((deck) => deck.id)
    expect(in_order).toEqual([second.id, first.id])
  })
})

describe('deleteDeck (contract)', () => {
  test('deletes only the given deck', async () => {
    const kept = await insertDeck({ title: 'Kept' })
    const dropped = await insertDeck({ title: 'Dropped' })

    await deleteDeck(dropped.id)

    const decks = await fetchMemberDecks()
    expect(decks.map((deck) => deck.id)).toEqual([kept.id])
  })
})
