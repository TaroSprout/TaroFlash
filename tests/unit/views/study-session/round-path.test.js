import { describe, test, expect } from 'vite-plus/test'
import {
  SIDE_SCALE,
  centreLineOf,
  centredIndexOf,
  currentIndexOf,
  roundPathOf,
  scaleAt
} from '@/views/study-session/session-round/round-path'

describe('roundPathOf', () => {
  test('lays the path out as finished, finished, current, locked', () => {
    expect(roundPathOf(900).map((stop) => stop.kind)).toEqual([
      'finished',
      'finished',
      'current',
      'locked'
    ])
  })

  test('carries the real target on the current stop only', () => {
    const stops = roundPathOf(987.6)

    expect(stops[2]).toEqual({ kind: 'current', target: 987.6 })
    expect(stops[0]).toEqual({ kind: 'finished', score: 1340, target: 1200 })
    expect(stops[3]).toEqual({ kind: 'locked' })
  })

  test('keeps a missing target missing', () => {
    expect(roundPathOf(null)[2]).toEqual({ kind: 'current', target: null })
  })
})

describe('currentIndexOf', () => {
  test('finds the current stop', () => {
    expect(currentIndexOf(roundPathOf(1))).toBe(2)
  })

  test('falls back to the first stop when none is current', () => {
    expect(currentIndexOf([{ kind: 'locked' }])).toBe(0)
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
