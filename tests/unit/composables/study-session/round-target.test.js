import { describe, test, expect } from 'vite-plus/test'
import { FOIL_POINTS_FACTOR, passPoints } from '@shared/rewards'
import { roundTarget, standingAt } from '@/composables/study-session/round-target'

describe('roundTarget', () => {
  const HAND = [{ recall: 0.9, risk: 0.1, hardness: 0 }]
  const EXPECTED_SCORE = 0.9 * passPoints(HAND[0])

  test('sums each dealt card at its recall times its pass points, eased at stage 1', () => {
    const dealt = [
      { recall: 0.9, risk: 0.1, hardness: 0 },
      { recall: 0.5, risk: 0.3, hardness: 0.25 }
    ]
    const expected = 0.72 * (0.9 * passPoints(dealt[0]) + 0.5 * passPoints(dealt[1]))

    expect(roundTarget(dealt, 1)).toBeCloseTo(expected, 12)
  })

  test('counts an overdue or lapsed card the same as a plain one', () => {
    const plain = {
      recall: 0.9,
      risk: 0.1,
      hardness: 0,
      foil: false,
      overdue: false,
      lapsed: false
    }
    const flagged = { ...plain, overdue: true, lapsed: true }

    expect(roundTarget([flagged], 1)).toBe(roundTarget([plain], 1))
  })

  test('counts a foil card at its recall times its foil pass points', () => {
    const plain = { recall: 0.9, risk: 0.1, hardness: 0, foil: false }
    const foil = { ...plain, foil: true }

    expect(roundTarget([foil], 1)).toBeCloseTo(roundTarget([plain], 1) * FOIL_POINTS_FACTOR, 12)
    expect(roundTarget([foil], 1)).toBeCloseTo(0.72 * 0.9 * passPoints(foil), 12)
  })

  test('asks for more of the expected score at a later stage', () => {
    expect(roundTarget(HAND, 3)).toBeCloseTo(EXPECTED_SCORE * 0.9504, 12)
  })

  test('an empty deal sets no target', () => {
    expect(roundTarget([], 1)).toBe(0)
  })
})

describe('standingAt', () => {
  test('scores the points times Fortune against the target', () => {
    expect(standingAt(1, { points: 10, fortune: 1.5 })).toEqual({
      points: 10,
      fortune: 1.5,
      target: 1,
      score: 15,
      reached: true
    })
  })

  test.each([
    [14.99, true],
    [15, true],
    [15.01, false]
  ])('against a target of %s, reaches it: %s', (target, reached) => {
    expect(standingAt(target, { points: 10, fortune: 1.5 }).reached).toBe(reached)
  })

  test('a round with no points falls short', () => {
    expect(standingAt(5, { points: 0, fortune: 1 })).toMatchObject({ score: 0, reached: false })
  })

  test('a round with no target never reaches it', () => {
    expect(standingAt(0, { points: 10, fortune: 1.5 }).reached).toBe(false)
  })
})
