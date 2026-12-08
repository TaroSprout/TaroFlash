import { describe, test, expect } from 'vite-plus/test'
import {
  SIDE_OPACITY,
  SIDE_SCALE,
  centredIndexOf,
  currentIndexOf,
  opacityAt,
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

describe('scaleAt / opacityAt', () => {
  test.each([
    [0, 1, 1],
    [1, SIDE_SCALE, SIDE_OPACITY],
    [0.5, 1 - (1 - SIDE_SCALE) / 2, 1 - (1 - SIDE_OPACITY) / 2]
  ])('at distance %d', (distance, scale, opacity) => {
    expect(scaleAt(distance)).toBeCloseTo(scale)
    expect(opacityAt(distance)).toBeCloseTo(opacity)
  })

  test.each([
    [-1, 1, 1],
    [3, SIDE_SCALE, SIDE_OPACITY]
  ])('clamps distance %d', (distance, scale, opacity) => {
    expect(scaleAt(distance)).toBeCloseTo(scale)
    expect(opacityAt(distance)).toBeCloseTo(opacity)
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
