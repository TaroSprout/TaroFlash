import { describe, test, expect } from 'vite-plus/test'
import { FSRS, createEmptyCard, generatorParameters } from 'ts-fsrs'
import {
  handCoverImagesOf,
  handTilesOf,
  handTileViewsOf,
  offerCardsOf,
  readingOrderOf,
  tileStatsOf,
  tileTiltOf,
  tileJitterOf
} from '@/views/study-session/session-hand/hand-tiles'
import { reviewedCard } from '@tests/helpers/reviewed-card'

const GREEN = { palette: 'green' }
const PINK = { palette: 'pink' }

const decks = [
  { id: 1, cover_config: GREEN },
  { id: 2, cover_config: PINK }
]

describe('handTilesOf', () => {
  test('keeps the dealt cards in deal order', () => {
    const cards = [
      { id: 30, deck_id: 1 },
      { id: 10, deck_id: 2 },
      { id: 20, deck_id: 1 }
    ]

    expect(handTilesOf(cards, decks).map((tile) => tile.card_id)).toEqual([30, 10, 20])
  })

  test("gives each tile its own deck's cover", () => {
    const cards = [
      { id: 1, deck_id: 2 },
      { id: 2, deck_id: 1 }
    ]

    expect(handTilesOf(cards, decks).map((tile) => tile.cover)).toEqual([PINK, GREEN])
  })

  test('leaves the cover unset for a card whose deck is missing or unknown', () => {
    const cards = [{ id: 1 }, { id: 2, deck_id: 99 }]

    expect(handTilesOf(cards, decks).map((tile) => tile.cover)).toEqual([undefined, undefined])
  })

  test('deals no tiles from an empty hand', () => {
    expect(handTilesOf([], decks)).toEqual([])
  })
})

describe('handCoverImagesOf', () => {
  test('lists each image cover once, in deal order', () => {
    const tiles = [
      { card_id: 1, cover: { image_path: 'b.png' } },
      { card_id: 2, cover: { image_path: 'a.png' } },
      { card_id: 3, cover: { image_path: 'b.png' } }
    ]

    expect(handCoverImagesOf(tiles)).toEqual(['b.png', 'a.png'])
  })

  test('skips tiles with no cover or a cover without an image', () => {
    const tiles = [{ card_id: 1 }, { card_id: 2, cover: GREEN }]

    expect(handCoverImagesOf(tiles)).toEqual([])
  })
})

const NOW = new Date('2026-01-01T00:00:00Z')
const SCHEDULER = new FSRS(generatorParameters())

function reviewed(options) {
  return reviewedCard(NOW, options)
}

const recalling = (recall) => ({ forgetting_curve: () => recall })

describe('tileJitterOf', () => {
  const ids = Array.from({ length: 200 }, (_, index) => index + 1)
  const jitters = ids.map(tileJitterOf)

  test('nudges every card at most 4px across and 36px up or down', () => {
    for (const { x, y } of jitters) {
      expect(Math.abs(x)).toBeLessThanOrEqual(4)
      expect(Math.abs(y)).toBeLessThanOrEqual(36)
    }
  })

  test('gives the same card the same nudge every time', () => {
    expect(ids.map(tileJitterOf)).toEqual(jitters)
  })

  test('nudges cards by differing amounts', () => {
    const distinct = new Set(jitters.map(({ x, y }) => `${x},${y}`))

    expect(distinct.size).toBeGreaterThan(10)
  })
})

describe('tileTiltOf', () => {
  const ids = Array.from({ length: 200 }, (_, index) => index + 1)
  const tilts = ids.map(tileTiltOf)

  test('tilts every tile between 0.3 and 1 degree either way', () => {
    for (const tilt of tilts) {
      expect(Math.abs(tilt)).toBeGreaterThanOrEqual(0.3)
      expect(Math.abs(tilt)).toBeLessThan(1)
    }
  })

  test('gives the same card the same tilt every time', () => {
    expect(ids.map(tileTiltOf)).toEqual(tilts)
  })

  test('tilts some tiles left and some right', () => {
    expect(tilts.some((tilt) => tilt > 0)).toBe(true)
    expect(tilts.some((tilt) => tilt < 0)).toBe(true)
  })
})

describe('readingOrderOf', () => {
  test('reads a full nine-card hand row by row across its columns', () => {
    const orders = Array.from({ length: 9 }, (_, index) => readingOrderOf(index, 9))

    expect(orders).toEqual([0, 3, 6, 1, 4, 7, 2, 5, 8])
  })

  test('reads a twenty-card hand across seven columns', () => {
    const orders = Array.from({ length: 20 }, (_, index) => readingOrderOf(index, 20))

    expect(orders.slice(0, 6)).toEqual([0, 7, 14, 1, 8, 15])
    expect(orders[18]).toBe(6)
    expect(orders[19]).toBe(13)
  })
})

describe('tileStatsOf', () => {
  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }]
  ])('marks %s as new', (_, card) => {
    expect(tileStatsOf(card, SCHEDULER, NOW)).toEqual({ kind: 'new' })
  })

  test('reads a reviewed card as its recall percent and difficulty', () => {
    const expected = Math.round(SCHEDULER.forgetting_curve(4, 10) * 100)

    expect(tileStatsOf(reviewed({ difficulty: 6.6 }), SCHEDULER, NOW)).toEqual({
      kind: 'known',
      recall: expected,
      difficulty: 7,
      overdue: false
    })
  })

  test('marks a reviewed card due on an earlier local day as overdue', () => {
    const at = new Date(2026, 0, 2, 9, 0)
    const card = reviewedCard(at)
    card.review.due = new Date(2026, 0, 1, 23, 59)

    expect(tileStatsOf(card, SCHEDULER, at).overdue).toBe(true)
  })

  test('leaves a reviewed card due earlier the same local day not overdue', () => {
    const at = new Date(2026, 0, 2, 9, 0)
    const card = reviewedCard(at)
    card.review.due = new Date(2026, 0, 2, 0, 1)

    expect(tileStatsOf(card, SCHEDULER, at).overdue).toBe(false)
  })

  test('leaves the recall unset when the curve cannot be read', () => {
    expect(tileStatsOf(reviewed({ last_review: null }), SCHEDULER, NOW).recall).toBeNull()
  })

  test.each([
    [1.2, 100],
    [-0.3, 0],
    [0.004, 0],
    [0.995, 100]
  ])('clamps and rounds a recall of %s to %s', (recall, percent) => {
    expect(tileStatsOf(reviewed(), recalling(recall), NOW).recall).toBe(percent)
  })

  test.each([
    [0.2, 1],
    [12, 10],
    [4.5, 5]
  ])('clamps and rounds a difficulty of %s to %s', (difficulty, shown) => {
    expect(tileStatsOf(reviewed({ difficulty }), SCHEDULER, NOW).difficulty).toBe(shown)
  })
})

describe('handTileViewsOf', () => {
  test('dresses each tile with its tilt, reading order and stats', () => {
    const cards = [
      { id: 1, deck_id: 1 },
      { ...reviewed(), id: 2, deck_id: 2 }
    ]

    const views = handTileViewsOf(cards, decks, { schedulerFor: () => SCHEDULER, at: NOW })

    expect(views.map((view) => view.card_id)).toEqual([1, 2])
    expect(views.map((view) => view.cover)).toEqual([GREEN, PINK])
    expect(views.map((view) => view.tilt)).toEqual([tileTiltOf(1), tileTiltOf(2)])
    expect(views.map((view) => view.order)).toEqual([0, 1])
    expect(views[0].stats).toEqual({ kind: 'new' })
    expect(views[1].stats.kind).toBe('known')
  })

  test("reads each card's recall through its own deck's scheduler", () => {
    const schedulers = { 1: recalling(0.2), 2: recalling(0.8) }
    const cards = [
      { ...reviewed(), id: 1, deck_id: 1 },
      { ...reviewed(), id: 2, deck_id: 2 }
    ]

    const views = handTileViewsOf(cards, decks, {
      schedulerFor: (deck_id) => schedulers[deck_id],
      at: NOW
    })

    expect(views.map((view) => view.stats.recall)).toEqual([20, 80])
  })
})

describe('offerCardsOf', () => {
  const cards = [
    { id: 1, deck_id: 1 },
    { id: 2, deck_id: 2 },
    { id: 3, deck_id: 1 },
    { id: 4, deck_id: 1 }
  ]

  test('lists the offered cards in offer order', () => {
    const offer = [{ card_id: 4 }, { card_id: 2 }, { card_id: 3 }]

    expect(offerCardsOf(offer, cards).map((card) => card.id)).toEqual([4, 2, 3])
  })

  test('skips an offered id with no card', () => {
    const offer = [{ card_id: 9 }, { card_id: 1 }]

    expect(offerCardsOf(offer, cards)).toEqual([cards[0]])
  })

  test('reads the offered tiles left to right', () => {
    const offered = offerCardsOf([{ card_id: 3 }, { card_id: 1 }], cards)
    const reading = { schedulerFor: () => new FSRS(generatorParameters()), at: new Date() }

    expect(handTileViewsOf(offered, decks, reading).map((tile) => tile.order)).toEqual([0, 1])
  })
})
