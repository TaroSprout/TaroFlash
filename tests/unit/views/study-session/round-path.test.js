import { describe, test, expect } from 'vite-plus/test'
import {
  SIDE_SCALE,
  centreLineOf,
  centredIndexOf,
  currentIndexOf,
  liftAt,
  roundPathOf,
  scaleAt
} from '@/views/study-session/session-round/round-path'

const FRESH = { stage: 1, rounds: [] }

const MID_RUN = {
  stage: 3,
  rounds: [
    { stage: 1, score: 1340.7, target: 1200.2 },
    { stage: 2, score: 2999.6, target: 2500.9 }
  ]
}

describe('roundPathOf', () => {
  test('lays a fresh run out as the current round, then a locked one', () => {
    expect(roundPathOf(FRESH, 900)).toEqual([
      { kind: 'current', stage: 1, target: 900 },
      { kind: 'locked', stage: 2 }
    ])
  })

  test("lays a run's finished rounds before its current and locked rounds, each at its stage", () => {
    expect(roundPathOf(MID_RUN, 3200)).toEqual([
      { kind: 'finished', stage: 1, score: 1340, target: 1200 },
      { kind: 'finished', stage: 2, score: 2999, target: 2500 },
      { kind: 'current', stage: 3, target: 3200 },
      { kind: 'locked', stage: 4 }
    ])
  })

  test('floors the current target', () => {
    expect(roundPathOf(FRESH, 987.6)[0]).toEqual({ kind: 'current', stage: 1, target: 987 })
  })

  test('keeps a missing target missing', () => {
    expect(roundPathOf(FRESH, null)[0]).toEqual({ kind: 'current', stage: 1, target: null })
  })
})

describe('currentIndexOf', () => {
  test('finds the current stop', () => {
    expect(currentIndexOf(roundPathOf(MID_RUN, 1))).toBe(2)
  })

  test('falls back to the first stop when none is current', () => {
    expect(currentIndexOf([{ kind: 'locked', stage: 2 }])).toBe(0)
  })
})

describe('scaleAt', () => {
  test.each([
    [0, 1],
    [1, SIDE_SCALE],
    [0.5, 1 - (1 - SIDE_SCALE) / 2]
  ])('at distance %d', (distance, scale) => {
    expect(scaleAt(distance)).toBeCloseTo(scale)
  })

  test.each([
    [-1, 1],
    [3, SIDE_SCALE]
  ])('clamps distance %d', (distance, scale) => {
    expect(scaleAt(distance)).toBeCloseTo(scale)
  })
})

describe('liftAt', () => {
  test.each([
    [0, 1],
    [0.25, 0.5],
    [0.5, 0],
    [1, 0]
  ])('at distance %d', (distance, lift) => {
    expect(liftAt(distance)).toBeCloseTo(lift)
  })

  test('eases out of the centre rather than dropping linearly', () => {
    expect(liftAt(0.1)).toBeGreaterThan(0.8)
  })

  test('treats a distance either side of the centre alike', () => {
    expect(liftAt(-0.2)).toBeCloseTo(liftAt(0.2))
  })
})

describe('centredIndexOf', () => {
  test.each([
    [0, 0],
    [140, 0],
    [160, 1],
    [600, 2],
    [5000, 3],
    [-200, 0]
  ])('scroll %d → stop %d', (scroll_left, index) => {
    expect(centredIndexOf(scroll_left, 300, 4)).toBe(index)
  })

  test('answers the first stop with no pitch or no stops', () => {
    expect(centredIndexOf(500, 0, 4)).toBe(0)
    expect(centredIndexOf(500, 300, 0)).toBe(0)
  })
})

describe('centreLineOf', () => {
  test('sits at the middle of the width when the pads match', () => {
    expect(centreLineOf(400, 20, 20)).toBe(200)
  })

  test('sits at the middle of the span between unequal pads', () => {
    expect(centreLineOf(466, 14, 98)).toBe(191)
  })

  test('sits at half the width with no pads', () => {
    expect(centreLineOf(390, 0, 0)).toBe(195)
  })
})
