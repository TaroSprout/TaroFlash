import { describe, test, expect } from 'vite-plus/test'
import { FOIL_POINTS_FACTOR, passPoints } from '@shared/rewards'
import { isBossStage, roundResult, roundTarget } from '@shared/round'

describe('roundTarget', () => {
  test('sums each dealt card at its recall times its pass points', () => {
    const dealt = [
      { recall: 0.9, risk: 0.1, hardness: 0 },
      { recall: 0.5, risk: 0.3, hardness: 0.25 }
    ]
    const expected = 0.9 * passPoints(dealt[0]) + 0.5 * passPoints(dealt[1])

    expect(roundTarget(dealt, 0)).toBeCloseTo(expected, 12)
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

    expect(roundTarget([flagged], 0)).toBe(roundTarget([plain], 0))
  })

  test('counts a foil card at its recall times its foil pass points', () => {
    const plain = { recall: 0.9, risk: 0.1, hardness: 0, foil: false }
    const foil = { ...plain, foil: true }

    expect(roundTarget([foil], 0)).toBeCloseTo(roundTarget([plain], 0) * FOIL_POINTS_FACTOR, 12)
    expect(roundTarget([foil], 0)).toBeCloseTo(0.9 * passPoints(foil), 12)
  })

  test.each([1, 2])('scales the baseline by 1.25 per tier at tier %i', (tier) => {
    const dealt = [{ recall: 0.9, risk: 0.1, hardness: 0 }]

    expect(roundTarget(dealt, tier)).toBeCloseTo(roundTarget(dealt, 0) * 1.25 ** tier, 12)
  })

  test('an empty deal sets no target', () => {
    expect(roundTarget([], 0)).toBe(0)
  })
})

describe('roundResult', () => {
  test('scores the points times Fortune', () => {
    const result = roundResult({ target: 1, points: 10, fortune: 1.5 })

    expect(result).toEqual({ target: 1, score: 15, cleared: true })
  })

  test.each([
    [15, true],
    [15.01, false]
  ])('against a target of %s, clears: %s', (target, cleared) => {
    expect(roundResult({ target, points: 10, fortune: 1.5 }).cleared).toBe(cleared)
  })

  test('a round with no points fails', () => {
    const result = roundResult({ target: 5, points: 0, fortune: 1 })

    expect(result).toEqual({ target: 5, score: 0, cleared: false })
  })
})

describe('isBossStage', () => {
  test('marks every third stage as a boss', () => {
    const stages = [1, 2, 3, 4, 5, 6].filter(isBossStage)

    expect(stages).toEqual([3, 6])
  })
})
