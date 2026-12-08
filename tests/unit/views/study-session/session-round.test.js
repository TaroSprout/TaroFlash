import { describe, test, expect } from 'vite-plus/test'
import { POINTS_PER_PASS } from '@shared/rewards'
import {
  passPoints,
  retentionFactor,
  roundResult,
  roundTarget
} from '@/views/study-session/session-round'

const recall = (weight) => Math.exp(-weight)

describe('passPoints', () => {
  test('scores a pass at its weight times its difficulty factor times the pass points', () => {
    expect(passPoints({ weight: 0.5, difficulty_factor: 0.25 })).toBe(0.5 * 0.25 * POINTS_PER_PASS)
  })
})

describe('roundTarget', () => {
  test('sums each dealt card at its recall times its pass points', () => {
    const dealt = [
      { weight: 0.2, difficulty_factor: 1 },
      { weight: Math.LN2, difficulty_factor: 0.625 }
    ]
    const expected = recall(0.2) * passPoints(dealt[0]) + 0.5 * passPoints(dealt[1])

    expect(roundTarget(dealt)).toBeCloseTo(expected, 12)
  })

  test('an empty deal sets no target', () => {
    expect(roundTarget([])).toBe(0)
  })
})

describe('retentionFactor', () => {
  test.each([
    ['divides the passes by the passes recall expected', [true, false], 0.1, 1 / (2 * recall(0.1))],
    ['exceeds 1, uncapped', [true], 2, 1 / recall(2)],
    ['floors at 0.5', [false], 0.01, 0.5],
    ['sits at 0.5 with no answers', [], 0, 0.5]
  ])('%s', (_, passes, weight, factor) => {
    const answers = passes.map((passed) => ({ passed, weight }))

    expect(retentionFactor(answers)).toBeCloseTo(factor, 12)
  })
})

describe('roundResult', () => {
  const answers = [{ passed: true, weight: Math.LN2 }]

  test('scores the points times Fortune times the retention factor', () => {
    const result = roundResult({ target: 1, points: 10, fortune: 1.5, answers })

    expect(result).toEqual({ target: 1, score: 30, retention_factor: 2, cleared: true })
  })

  test.each([
    [30, true],
    [30.01, false]
  ])('against a target of %s, clears: %s', (target, cleared) => {
    expect(roundResult({ target, points: 10, fortune: 1.5, answers }).cleared).toBe(cleared)
  })

  test('a round with no answers fails', () => {
    const result = roundResult({ target: 5, points: 0, fortune: 1, answers: [] })

    expect(result).toEqual({ target: 5, score: 0, retention_factor: 0.5, cleared: false })
  })
})
