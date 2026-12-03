import { describe, test, expect, vi } from 'vite-plus/test'
import { draftQueue, indexDecks } from '@/views/study-session/deck-index'
import { HAND_SIZE } from '@/utils/review-pacing/defaults'

function makeDeck(overrides = {}) {
  return {
    id: 1,
    title: 'Deck',
    starting_side: 'front',
    shuffle: false,
    cover_config: null,
    card_attributes: null,
    desired_retention: 90,
    learning_steps: ['1m', '10m'],
    relearning_steps: ['10m'],
    leech_threshold: 8,
    max_interval: null,
    ...overrides
  }
}

function makeCards(deck_id, ids) {
  return ids.map((id) => ({ id, deck_id }))
}

function sequence(...values) {
  const roll = vi.fn()
  for (const value of values) roll.mockReturnValueOnce(value)
  return roll.mockReturnValue(0)
}

function ids(draft) {
  return draft.cards.map((card) => card.id)
}

describe('indexDecks', () => {
  test('returns the same index for the same deck array', () => {
    const decks = [makeDeck()]

    expect(indexDecks(decks)).toBe(indexDecks(decks))
  })

  test('builds a fresh index for a new deck array', () => {
    expect(indexDecks([makeDeck()])).not.toBe(indexDecks([makeDeck()]))
  })
})

describe('appearanceFor', () => {
  test('returns cover_config and card_attributes for a known deck_id', () => {
    const cover = { bg_color: 'blue-500' }
    const attrs = { text_size: 4 }
    const index = indexDecks([makeDeck({ id: 1, cover_config: cover, card_attributes: attrs })])

    expect(index.appearanceFor(1)).toEqual({ cover_config: cover, card_attributes: attrs })
  })

  test.each([[999], [undefined]])('returns an empty object for deck_id %s', (deck_id) => {
    const index = indexDecks([makeDeck({ id: 1 })])

    expect(index.appearanceFor(deck_id)).toEqual({})
  })

  test('resolves each deck independently in a multi-deck session', () => {
    const cover1 = { bg_color: 'red-500' }
    const cover2 = { bg_color: 'blue-500' }
    const index = indexDecks([
      makeDeck({ id: 1, cover_config: cover1 }),
      makeDeck({ id: 2, cover_config: cover2 })
    ])

    expect(index.appearanceFor(1).cover_config).toEqual(cover1)
    expect(index.appearanceFor(2).cover_config).toEqual(cover2)
  })
})

describe('schedulerFor', () => {
  test('returns a distinct FSRS instance per deck', () => {
    const index = indexDecks([
      makeDeck({ id: 1, desired_retention: 70 }),
      makeDeck({ id: 2, desired_retention: 97 })
    ])

    expect(index.schedulerFor(1)).not.toBe(index.schedulerFor(2))
  })

  test('returns the same instance for repeated calls on the same deck', () => {
    const index = indexDecks([makeDeck({ id: 1 })])

    expect(index.schedulerFor(1)).toBe(index.schedulerFor(1))
  })

  test('shares one instance across every lookup of the same deck array', () => {
    const decks = [makeDeck({ id: 1 })]

    expect(indexDecks(decks).schedulerFor(1)).toBe(indexDecks(decks).schedulerFor(1))
  })

  test('builds request_retention from the whole-number percent', () => {
    const index = indexDecks([makeDeck({ id: 1, desired_retention: 85 })])

    expect(index.schedulerFor(1).parameters.request_retention).toBe(0.85)
  })

  test('falls back to one shared default instance for an unknown/undefined deck_id', () => {
    const index = indexDecks([makeDeck({ id: 1 })])

    expect(index.schedulerFor(999)).toBeDefined()
    expect(index.schedulerFor(undefined)).toBe(index.schedulerFor(999))
  })

  test('maps a null max_interval to the FSRS uncapped default', () => {
    const index = indexDecks([makeDeck({ id: 1, max_interval: null })])

    expect(index.schedulerFor(1).parameters.maximum_interval).toBe(36500)
  })

  test('passes a concrete max_interval through as-is', () => {
    const index = indexDecks([makeDeck({ id: 1, max_interval: 120 })])

    expect(index.schedulerFor(1).parameters.maximum_interval).toBe(120)
  })
})

describe('startingSideFor', () => {
  test('returns each deck own starting_side value, "random" verbatim', () => {
    const index = indexDecks([
      makeDeck({ id: 1, starting_side: 'front' }),
      makeDeck({ id: 2, starting_side: 'back' }),
      makeDeck({ id: 3, starting_side: 'random' })
    ])

    expect([1, 2, 3].map(index.startingSideFor)).toEqual(['front', 'back', 'random'])
  })

  test.each([[999], [undefined]])('falls back to "front" for deck_id %s', (deck_id) => {
    const index = indexDecks([makeDeck({ id: 1, starting_side: 'back' })])

    expect(index.startingSideFor(deck_id)).toBe('front')
  })
})

describe('thresholdFor', () => {
  test('returns each deck own leech_threshold', () => {
    const index = indexDecks([
      makeDeck({ id: 1, leech_threshold: 4 }),
      makeDeck({ id: 2, leech_threshold: 16 })
    ])

    expect(index.thresholdFor(1)).toBe(4)
    expect(index.thresholdFor(2)).toBe(16)
  })

  test('falls back to DEFAULT_LEECH_THRESHOLD for an unknown/undefined deck_id', () => {
    const index = indexDecks([makeDeck({ id: 1, leech_threshold: 4 })])

    expect(index.thresholdFor(999)).toBe(8)
    expect(index.thresholdFor(undefined)).toBe(8)
  })
})

describe('covers', () => {
  test('lists truthy cover_configs in deck order', () => {
    const cover1 = { bg_color: 'red-500' }
    const cover2 = { bg_color: 'blue-500' }
    const index = indexDecks([
      makeDeck({ id: 1, cover_config: cover1 }),
      makeDeck({ id: 2, cover_config: null }),
      makeDeck({ id: 3, cover_config: cover2 })
    ])

    expect(index.covers).toEqual([cover1, cover2])
  })

  test('is empty for an empty deck list', () => {
    expect(indexDecks([]).covers).toEqual([])
  })
})

describe('draftQueue — ordering', () => {
  const two_decks = () => indexDecks([makeDeck({ id: 1 }), makeDeck({ id: 2 })])

  test('sequential groups cards deck-by-deck in first-seen deck order', () => {
    const cards = [...makeCards(1, [101, 102]), ...makeCards(2, [201]), ...makeCards(1, [103])]

    const draft = draftQueue(cards, [], two_decks(), 'sequential', sequence())

    expect(ids(draft)).toEqual([101, 102, 103, 201])
  })

  test('even_spread distributes each deck evenly across the queue', () => {
    const cards = [...makeCards(1, [101, 102, 103, 104]), ...makeCards(2, [201, 202])]

    const draft = draftQueue(cards, [], two_decks(), 'even_spread', sequence())

    expect(ids(draft)).toEqual([101, 201, 102, 103, 202, 104])
  })

  test('random merges decks in the order the rolls pick, keeping each deck order', () => {
    const cards = [...makeCards(1, [101, 102]), ...makeCards(2, [201])]

    const draft = draftQueue(cards, [], two_decks(), 'random', sequence(0, 0.99))

    expect(ids(draft)).toEqual([201, 101, 102])
  })

  test.each(['sequential', 'even_spread', 'random'])(
    '%s returns a single deck verbatim',
    (ordering) => {
      const cards = makeCards(1, [1, 2, 3])

      const draft = draftQueue(cards, [], two_decks(), ordering, sequence(0.99, 0.99))

      expect(ids(draft)).toEqual([1, 2, 3])
    }
  )

  test('a shuffle deck is reordered by the injected random', () => {
    const index = indexDecks([makeDeck({ id: 1, shuffle: true })])
    const cards = makeCards(1, [1, 2, 3])

    const draft = draftQueue(cards, [], index, 'sequential', sequence(0, 0))

    expect(ids(draft)).toEqual([2, 3, 1])
  })

  test('a non-shuffle deck never draws a roll under sequential ordering', () => {
    const roll = sequence()

    draftQueue(makeCards(1, [1, 2, 3]), [], two_decks(), 'sequential', roll)

    expect(roll).not.toHaveBeenCalled()
  })
})

describe('draftQueue — sides', () => {
  const index = () =>
    indexDecks([
      makeDeck({ id: 1, starting_side: 'front' }),
      makeDeck({ id: 2, starting_side: 'back' }),
      makeDeck({ id: 3, starting_side: 'random' })
    ])

  test('rolls a side for each card in a "random" deck only, in queue order', () => {
    const roll = sequence(0.1, 0.9)
    const cards = [
      { id: 1, deck_id: 3 },
      { id: 2, deck_id: 1 },
      { id: 3, deck_id: 2 },
      { id: 4, deck_id: 3 }
    ]

    const draft = draftQueue(cards, [], index(), 'sequential', roll)

    expect(draft.sides).toEqual({ 1: 'front', 4: 'back' })
    expect(roll).toHaveBeenCalledTimes(2)
  })

  test('rolls nothing when no deck is "random"', () => {
    const roll = sequence()

    const draft = draftQueue([{ id: 1, deck_id: 1 }], [], index(), 'sequential', roll)

    expect(draft.sides).toEqual({})
    expect(roll).not.toHaveBeenCalled()
  })
})

describe('draftQueue — hand', () => {
  const two_decks = () => indexDecks([makeDeck({ id: 1 }), makeDeck({ id: 2 })])

  function range(from, count) {
    return Array.from({ length: count }, (_, i) => from + i)
  }

  test('sequential cuts the ordered pile at HAND_SIZE', () => {
    const cards = [...makeCards(1, range(100, 15)), ...makeCards(2, range(200, 15))]

    const draft = draftQueue(cards, [], two_decks(), 'sequential', sequence())

    expect(ids(draft)).toEqual([...range(100, 15), ...range(200, 5)])
  })

  test('even_spread cuts after spreading, so both decks reach the hand', () => {
    const cards = [...makeCards(1, range(100, 20)), ...makeCards(2, range(200, 20))]

    const draft = draftQueue(cards, [], two_decks(), 'even_spread', sequence())

    expect(draft.cards).toHaveLength(HAND_SIZE)
    expect(draft.cards.filter((card) => card.deck_id === 1)).toHaveLength(10)
    expect(draft.cards.filter((card) => card.deck_id === 2)).toHaveLength(10)
  })

  const NOW = new Date('2026-12-03T12:00:00Z')

  function makeReviews(deck_id, ids, days_ago = 10, stability = 5) {
    const last_review = new Date(NOW.getTime() - days_ago * 86_400_000).toISOString()
    return ids.map((id) => ({ id, deck_id, review: { last_review, stability } }))
  }

  test('sequential keeps a later deck due reviews when an earlier deck has many new cards', () => {
    const cards = [...makeCards(1, range(100, 50)), ...makeReviews(2, range(200, 30))]

    const draft = draftQueue(cards, [], two_decks(), 'sequential', sequence(), NOW)

    expect(ids(draft)).toEqual([...range(100, 5), ...range(200, 15)])
  })

  test('new cards backfill the hand when few reviews are due', () => {
    const cards = [...makeCards(1, range(100, 50)), ...makeReviews(2, range(200, 3))]

    const draft = draftQueue(cards, [], two_decks(), 'sequential', sequence(), NOW)

    expect(ids(draft)).toEqual([...range(100, 17), ...range(200, 3)])
  })

  test('the hand keeps the reviews with the lowest recall chance across decks', () => {
    const cards = [
      ...makeReviews(1, range(100, 10), 1),
      ...makeReviews(2, range(200, 10), 30),
      ...makeReviews(2, [300], 30, 0)
    ]

    const draft = draftQueue(cards, [], two_decks(), 'sequential', sequence(), NOW)

    expect(ids(draft)).toHaveLength(HAND_SIZE)
    expect(ids(draft)).toContain(300)
    expect(ids(draft).filter((id) => id < 200)).toHaveLength(9)
  })

  test('top-up fills only the empty slots, in server order', () => {
    const cards = makeCards(1, [1, 2, 3, 4, 5])
    const top_up = [...makeCards(2, [203, 201]), ...makeCards(1, range(100, 20))]

    const draft = draftQueue(cards, top_up, two_decks(), 'sequential', sequence())

    expect(ids(draft)).toEqual([1, 2, 3, 4, 5, 203, 201, ...range(100, 13)])
  })

  test('top-up is skipped when the pile already fills the hand', () => {
    const cards = makeCards(1, range(1, 25))

    const draft = draftQueue(cards, makeCards(2, [201]), two_decks(), 'sequential', sequence())

    expect(ids(draft)).toEqual(range(1, HAND_SIZE))
  })

  test('top-up alone deals the hand when the pile is empty', () => {
    const draft = draftQueue([], makeCards(2, [202, 201]), two_decks(), 'sequential', sequence())

    expect(ids(draft)).toEqual([202, 201])
  })

  test('top-up cards from a "random" deck get a side roll', () => {
    const index = indexDecks([
      makeDeck({ id: 1, starting_side: 'front' }),
      makeDeck({ id: 2, starting_side: 'random' })
    ])
    const roll = sequence(0.9)

    const draft = draftQueue(makeCards(1, [1]), makeCards(2, [201]), index, 'sequential', roll)

    expect(draft.sides).toEqual({ 201: 'back' })
  })
})
