import { describe, test, expect } from 'vite-plus/test'
import { overlaps } from '@/game/overlap'

const CARD = { width: 100, height: 100 }

function placed(change) {
  return { x: 0, y: 0, tilt: 0, scale: 1, depth: 0, ...change }
}

function boxFrom(left, top) {
  return { left, right: left + 200, top, bottom: top + 200 }
}

describe('overlaps', () => {
  test.each([
    ['a card reaching into the box', {}, boxFrom(49, -100), true],
    ['a card touching the box’s side', {}, boxFrom(50, -100), false],
    ['a card touching the box’s top', {}, boxFrom(-100, 50), false],
    ['a card that reaches the box only when tilted', { tilt: 45 }, boxFrom(55, -100), true],
    ['a tilted card whose corner passes the box’s corner', { tilt: 45 }, boxFrom(45, 45), false],
    ['a card that reaches the box only when enlarged', { scale: 1.2 }, boxFrom(55, -100), true],
    ['a card that has shrunk clear of the box', { scale: 0.5 }, boxFrom(45, -100), false]
  ])('is right for %s', (_, change, box, expected) => {
    const placement = placed(change)

    expect(overlaps(placement, CARD, box)).toBe(expected)
  })
})
