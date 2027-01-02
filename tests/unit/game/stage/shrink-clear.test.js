import { describe, expect, test } from 'vite-plus/test'
import { NO_OBSTACLE } from '@/game/stage'
import { shrinkClear } from '@/game/stage/shrink-clear'
import { reachOf } from '@tests/support/game/stage/reach'

const MIDDLE = 200
const HEIGHT = 300
const TALL = reachOf(100, 400)

function rowOf({ parts = TALL, last = 2, gap = 120, ...row } = {}) {
  return {
    x: { lastStop: () => last },
    lookAt: (stop, { x }) => ({ x: MIDDLE + gap * (stop - x), y: HEIGHT, tilt: 0, scale: 1 }),
    reachAt: () => parts,
    ...row
  }
}

function lockedRowOf(parts) {
  return rowOf({ parts, isLocked: (axis) => axis === 'x' })
}

function shrinkAt(row, corner, { stop = 0, x = 0, y = 0 } = {}) {
  return shrinkClear(row, () => corner)(stop, { x, y })
}

describe('shrinkClear', () => {
  test.each([
    ['beside', { left: 230, bottom: 280 }, 0.6],
    ['below', { left: 210, bottom: 150 }, 0.75]
  ])('clears %s the corner when that shrinks less', (_, corner, shrink) => {
    expect(shrinkAt(lockedRowOf(TALL), corner)).toBeCloseTo(shrink)
  })

  test('shrinks a row that moves sideways enough to pass below the corner', () => {
    expect(shrinkAt(rowOf(), { left: 260, bottom: 150 })).toBeCloseTo(0.75)
  })

  test('never grows what has room to spare', () => {
    expect(shrinkAt(rowOf(), { left: 260, bottom: 50 })).toBe(1)
  })

  test.each([
    ['moves sideways', rowOf()],
    ['is locked', lockedRowOf(TALL)]
  ])('never goes under 25%% on a row that %s', (_, row) => {
    expect(shrinkAt(row, { left: 201, bottom: 299 })).toBe(0.25)
  })

  test('is 1 with no obstacle', () => {
    expect(shrinkAt(rowOf(), NO_OBSTACLE)).toBe(1)
  })

  test('lets a narrow raised part clear beside while the body clears below', () => {
    const corner = { left: 230, bottom: 220 }
    const [body] = reachOf(100, 200)
    const lid = { left: -20, right: 20, top: -250, bottom: -50 }
    const around_both = { ...body, top: lid.top }

    expect(shrinkAt(lockedRowOf([body, lid]), corner)).toBeCloseTo(0.8)
    expect(shrinkAt(lockedRowOf([around_both]), corner)).toBeCloseTo(0.6)
  })

  test.each([1, 4, 20])('is the same number with %i objects on the row', (count) => {
    const row = rowOf({ last: count - 1, gap: 30 })

    for (let stop = 0; stop < count; stop += 1) {
      expect(shrinkAt(row, { left: 260, bottom: 240 }, { stop })).toBeCloseTo(0.3)
    }
  })

  test('follows the corner as it moves', () => {
    let corner = { left: 260, bottom: 150 }
    const shrinkOf = shrinkClear(rowOf(), () => corner)
    expect(shrinkOf(0, { x: 0, y: 0 })).toBeCloseTo(0.75)

    corner = { left: 260, bottom: 200 }
    expect(shrinkOf(0, { x: 0, y: 0 })).toBeCloseTo(0.5)
  })
})

describe('shrinkClear at a stop locked sideways', () => {
  const CORNER = { left: 260, bottom: 150 }
  const SHARED = 0.75
  const OWN = 0.6

  function rowLockedAt(locked_stop) {
    return rowOf({
      y: { track: { lastStop: () => 1 }, span: 800 },
      isLocked: (axis, down) => axis === 'x' && down === locked_stop,
      reachAt: (_, { y }) => reachOf(200, y === locked_stop ? 600 : 400)
    })
  }

  function shrinksAt(row, x, y) {
    return [0, 1, 2].map((stop) => shrinkAt(row, CORNER, { stop, x, y }))
  }

  function expectShrinks(shrinks, expected) {
    shrinks.forEach((shrink, stop) => expect(shrink).toBeCloseTo(expected[stop]))
  }

  test('only the selected one takes that stop’s shrink, and its neighbours keep the last', () => {
    const row = rowLockedAt(1)

    expectShrinks(shrinksAt(row, 1, 0), [SHARED, SHARED, SHARED])
    expectShrinks(shrinksAt(row, 1, 1), [SHARED, OWN, SHARED])
  })

  test('the shrink goes evenly from one stop to the next, and stays put past the ends', () => {
    const row = rowLockedAt(1)
    const half_way = (SHARED + OWN) / 2

    expectShrinks(shrinksAt(row, 1, 0.5), [SHARED, half_way, SHARED])
    expectShrinks(shrinksAt(row, 1, -0.2), [SHARED, SHARED, SHARED])
    expectShrinks(shrinksAt(row, 1, 1.2), [SHARED, OWN, SHARED])
  })

  test('two either side of the centre share it by how near they are', () => {
    const half_near = (SHARED + OWN) / 2

    expectShrinks(shrinksAt(rowLockedAt(1), 0.5, 1), [half_near, half_near, SHARED])
  })

  test('neighbours keep their full size when no stop comes before it', () => {
    expectShrinks(shrinksAt(rowLockedAt(0), 1, 0), [1, OWN, 1])
  })
})
