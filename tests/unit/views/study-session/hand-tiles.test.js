import { describe, test, expect } from 'vite-plus/test'
import {
  handTilesOf,
  handTileViewsOf,
  offerCardsOf,
  readingOrderOf,
  tileTiltOf,
  tileJitterOf
} from '@/views/study-session/session-hand/hand-tiles'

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

describe('handTileViewsOf', () => {
  const cards = [
    { id: 1, deck_id: 1 },
    { id: 2, deck_id: 2 }
  ]

  test('dresses each tile with its cover, tilt, reading order and traits', () => {
    const views = handTileViewsOf(cards, decks, { 1: ['mature', 'hard'], 2: ['learning'] })

    expect(views).toEqual([
      { card_id: 1, cover: GREEN, tilt: tileTiltOf(1), order: 0, traits: ['mature', 'hard'] },
      { card_id: 2, cover: PINK, tilt: tileTiltOf(2), order: 1, traits: ['learning'] }
    ])
  })

  test('gives a card that was not dealt no traits', () => {
    const views = handTileViewsOf(cards, decks, { 1: ['overdue'] })

    expect(views.map((view) => view.traits)).toEqual([['overdue'], []])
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

    expect(handTileViewsOf(offered, decks, {}).map((tile) => tile.order)).toEqual([0, 1])
  })
})
