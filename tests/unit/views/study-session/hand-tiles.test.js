import { describe, test, expect } from 'vite-plus/test'
import { handCoverImagesOf, handTilesOf } from '@/views/study-session/session-hand/hand-tiles'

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
