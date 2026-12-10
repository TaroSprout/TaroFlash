import { describe, test, expect } from 'vite-plus/test'
import { tuckOffsets } from '@/utils/animations/offer-tuck'

const SIZE = { width: 200, height: 200 * (8 / 7) }
const TUCK_SHARE = 0.5

function row(...card_ids) {
  const middle = (card_ids.length - 1) / 2

  return card_ids.map((card_id, index) => ({
    card_id,
    shift: (index - middle) * 0.36,
    jitter_x: 0,
    tilt: 0
  }))
}

describe('tuckOffsets', () => {
  test('tucks nothing when the stack order is unchanged', () => {
    const offsets = tuckOffsets(row(1, 2, 3), { before: [3, 2, 1], after: [3, 2, 1] }, SIZE)

    expect(offsets.size).toBe(0)
  })

  test('tucks only the cards that trade places, leaving the others put', () => {
    const offsets = tuckOffsets(row(1, 2, 3), { before: [3, 2, 1], after: [3, 1, 2] }, SIZE)

    expect([...offsets.keys()].sort((a, b) => a - b)).toEqual([1, 2])
  })

  test('slides the cards that trade places half the distance that would fully clear them', () => {
    const cards = row(1, 2, 3)
    const offsets = tuckOffsets(cards, { before: [3, 2, 1], after: [1, 2, 3] }, SIZE)
    const overlap = SIZE.width - 0.36 * SIZE.width

    expect(offsets.get(1)).toBeCloseTo(-overlap * TUCK_SHARE)
    expect(offsets.get(2)).toBe(0)
    expect(offsets.get(3)).toBeCloseTo(overlap * TUCK_SHARE)
  })

  test('widens the tuck for a tilted card, whose bounds reach further', () => {
    const flat = row(1, 2)
    const tilted = flat.map((card) => ({ ...card, tilt: 2 }))
    const restack = { before: [2, 1], after: [1, 2] }
    const flat_offset = tuckOffsets(flat, restack, SIZE).get(2)
    const tilted_offset = tuckOffsets(tilted, restack, SIZE).get(2)

    expect(tilted_offset).toBeGreaterThan(flat_offset)
  })
})
