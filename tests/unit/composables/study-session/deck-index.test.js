import { describe, test, expect, vi } from 'vite-plus/test'
import {
  coverPathsOf,
  draftQueue,
  indexDecks,
  SCHEDULER
} from '@/composables/study-session/deck-index'
import { HAND_SIZE } from '@/utils/review-pacing/defaults'

function makeDeck(overrides = {}) {
  return {
    id: 1,
    title: 'Deck',
    starting_side: 'front',
    shuffle: false,
    cover_config: null,
    card_attributes: null,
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

function sorted(draft) {
  return ids(draft).sort((a, b) => a - b)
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

describe('text deck ids', () => {
  test('two decks each keep their own cover, card design, starting side and shuffle', () => {
    const red = { cover_config: { bg_color: 'red-500' }, card_attributes: { text_size: 4 } }
    const blue = { cover_config: { bg_color: 'blue-500' }, card_attributes: { text_size: 6 } }
    const index = indexDecks([
      makeDeck({ id: '1', ...red, starting_side: 'back', shuffle: false }),
      makeDeck({ id: '2', ...blue, starting_side: 'random', shuffle: true })
    ])

    expect(['1', '2'].map(index.appearanceFor)).toEqual([red, blue])
    expect(['1', '2'].map(index.startingSideFor)).toEqual(['back', 'random'])
    expect(['1', '2'].map(index.shuffleFor)).toEqual([false, true])
  })
})

describe('SCHEDULER', () => {
  test('schedules with the app fixed pacing', () => {
    expect(SCHEDULER.parameters).toMatchObject({
      request_retention: 0.9,
      learning_steps: ['1m', '10m'],
      relearning_steps: ['10m'],
      maximum_interval: 36500,
      enable_fuzz: true
    })
  })

  test('is not exposed per deck on the index', () => {
    expect(indexDecks([makeDeck()])).not.toHaveProperty('schedulerFor')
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

describe('coverPathsOf', () => {
  test("lists each dealt card's deck image cover once, in deal order", () => {
    const decks = [
      { id: 1, cover_config: { image_path: 'a.png' } },
      { id: 2, cover_config: { image_path: 'b.png' } }
    ]
    const cards = [{ deck_id: 2 }, { deck_id: 1 }, { deck_id: 2 }]

    expect(coverPathsOf(cards, decks)).toEqual(['b.png', 'a.png'])
  })

  test('skips cards with no deck, an unknown deck, or a deck cover without an image', () => {
    const decks = [{ id: 1, cover_config: { palette: 'green' } }, { id: 2 }]
    const cards = [{}, { deck_id: 99 }, { deck_id: 1 }, { deck_id: 2 }]

    expect(coverPathsOf(cards, decks)).toEqual([])
  })
})

describe('draftQueue — ordering', () => {
  const two_decks = () => indexDecks([makeDeck({ id: 1 }), makeDeck({ id: 2 })])

  test('merges decks in the order the rolls pick, keeping each deck order', () => {
    const cards = [...makeCards(1, [101, 102]), ...makeCards(2, [201])]

    const draft = draftQueue(cards, [], two_decks(), sequence(0, 0.99))

    expect(ids(draft)).toEqual([201, 101, 102])
  })

  test('returns a single deck verbatim', () => {
    const cards = makeCards(1, [1, 2, 3])

    const draft = draftQueue(cards, [], two_decks(), sequence(0.99, 0.99))

    expect(ids(draft)).toEqual([1, 2, 3])
  })

  test('a shuffle deck is reordered by the injected random', () => {
    const index = indexDecks([makeDeck({ id: 1, shuffle: true })])
    const cards = makeCards(1, [1, 2, 3])

    const draft = draftQueue(cards, [], index, sequence(0, 0))

    expect(ids(draft)).toEqual([2, 3, 1])
  })
})

describe('draftQueue — sides', () => {
  const index = () =>
    indexDecks([
      makeDeck({ id: 1, starting_side: 'front' }),
      makeDeck({ id: 2, starting_side: 'back' }),
      makeDeck({ id: 3, starting_side: 'random' })
    ])

  test('rolls a side for each card in a "random" deck only, after the merge', () => {
    const roll = sequence(0, 0, 0, 0.1, 0.9)
    const cards = [
      { id: 1, deck_id: 3 },
      { id: 2, deck_id: 1 },
      { id: 3, deck_id: 2 },
      { id: 4, deck_id: 3 }
    ]

    const draft = draftQueue(cards, [], index(), roll)

    expect(ids(draft)).toEqual([1, 2, 3, 4])
    expect(draft.sides).toEqual({ 1: 'front', 4: 'back' })
    expect(roll).toHaveBeenCalledTimes(5)
  })

  test('rolls nothing when no deck is "random"', () => {
    const roll = sequence()

    const draft = draftQueue([{ id: 1, deck_id: 1 }], [], index(), roll)

    expect(draft.sides).toEqual({})
    expect(roll).not.toHaveBeenCalled()
  })
})

describe('draftQueue — hand', () => {
  const two_decks = () => indexDecks([makeDeck({ id: 1 }), makeDeck({ id: 2 })])

  function range(from, count) {
    return Array.from({ length: count }, (_, i) => from + i)
  }

  test('cuts the merged pile at HAND_SIZE', () => {
    const cards = [...makeCards(1, range(100, 15)), ...makeCards(2, range(200, 15))]

    const draft = draftQueue(cards, [], two_decks(), sequence())

    expect(draft.cards).toHaveLength(HAND_SIZE)
  })

  const NOW = new Date('2026-12-03T12:00:00Z')

  function makeReviews(deck_id, ids, days_ago = 10, stability = 5) {
    const last_review = new Date(NOW.getTime() - days_ago * 86_400_000).toISOString()
    return ids.map((id) => ({ id, deck_id, review: { last_review, stability } }))
  }

  test('keeps a later deck due reviews when an earlier deck has many new cards', () => {
    const cards = [...makeCards(1, range(100, 50)), ...makeReviews(2, range(200, 30))]

    const draft = draftQueue(cards, [], two_decks(), sequence(), NOW)

    expect(sorted(draft)).toEqual([...range(100, 5), ...range(200, 16)])
  })

  test('new cards backfill the hand when few reviews are due', () => {
    const cards = [...makeCards(1, range(100, 50)), ...makeReviews(2, range(200, 3))]

    const draft = draftQueue(cards, [], two_decks(), sequence(), NOW)

    expect(sorted(draft)).toEqual([...range(100, 18), ...range(200, 3)])
  })

  test('the hand keeps the reviews with the lowest recall chance across decks', () => {
    const cards = [
      ...makeReviews(1, range(100, 10), 1),
      ...makeReviews(2, range(200, 11), 30),
      ...makeReviews(2, [300], 30, 0)
    ]

    const draft = draftQueue(cards, [], two_decks(), sequence(), NOW)

    expect(ids(draft)).toHaveLength(HAND_SIZE)
    expect(ids(draft)).toContain(300)
    expect(ids(draft).filter((id) => id < 200)).toHaveLength(9)
  })

  test('top-up fills only the empty slots, taking the server picks in order', () => {
    const cards = makeCards(1, [1, 2, 3, 4, 5])
    const top_up = [...makeCards(2, [203, 201]), ...makeCards(1, range(100, 20))]

    const draft = draftQueue(cards, top_up, two_decks(), Math.random)

    expect(sorted(draft)).toEqual([1, 2, 3, 4, 5, ...range(100, 14), 201, 203])
  })

  test('top-up cards are scattered through the pile, which keeps its own order', () => {
    const cards = makeCards(1, [1, 2, 3, 4, 5])
    const top_up = makeCards(2, [201, 202, 203])

    const draft = draftQueue(
      cards,
      top_up,
      two_decks(),
      sequence(0.5, 0.5, 0.9, 0.1, 0.7, 0.3, 0.9)
    )

    expect(ids(draft)).toEqual([1, 2, 3, 4, 202, 201, 5, 203])
  })

  test('top-up is skipped when the pile already fills the hand', () => {
    const cards = makeCards(1, range(1, 25))

    const draft = draftQueue(cards, makeCards(2, [201]), two_decks(), sequence())

    expect(ids(draft)).toEqual(range(1, HAND_SIZE))
  })

  test('top-up alone deals the hand when the pile is empty', () => {
    const draft = draftQueue([], makeCards(2, [202, 201]), two_decks(), sequence())

    expect(sorted(draft)).toEqual([201, 202])
  })

  test('top-up cards from a "random" deck get a side roll', () => {
    const index = indexDecks([
      makeDeck({ id: 1, starting_side: 'front' }),
      makeDeck({ id: 2, starting_side: 'random' })
    ])
    const roll = sequence(0, 0.9)

    const draft = draftQueue(makeCards(1, [1]), makeCards(2, [201]), index, roll)

    expect(draft.sides).toEqual({ 201: 'back' })
  })
})
