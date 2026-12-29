import { describe, test, expect } from 'vite-plus/test'
import { swipeDirection } from '@/game/stage/swipe'

describe('swipeDirection', () => {
  test.each([
    ['right', 'straight', 51, 0],
    ['left', 'straight', -51, 0],
    ['down', 'straight', 0, 51],
    ['up', 'straight', 0, -51],
    ['right', 'mostly sideways', 80, 60],
    ['left', 'mostly sideways', -80, 60],
    ['down', 'mostly vertical', 60, 80],
    ['up', 'mostly vertical', 60, -80],
    ['right', 'exactly diagonal', 80, -80],
    ['left', 'exactly diagonal', -80, -80]
  ])('goes %s when the drag is %s (%i, %i)', (direction, _, dx, dy) => {
    expect(swipeDirection(dx, dy)).toBe(direction)
  })

  test.each([
    [0, 0],
    [50, 50],
    [-50, 0]
  ])('a drag of %i, %i is no swipe, as only more than 50px is', (dx, dy) => {
    expect(swipeDirection(dx, dy)).toBeNull()
  })
})
