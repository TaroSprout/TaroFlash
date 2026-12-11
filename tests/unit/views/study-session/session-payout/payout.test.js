import { describe, test, expect } from 'vite-plus/test'
import {
  buildAwards,
  LADDER_SPAN,
  NO_LOOT,
  payoutMarks,
  payoutResultOf,
  rowLabelOf,
  totalEarned
} from '@/views/study-session/session-payout/payout'

function result(points, fortune = 1, target = 1000) {
  return { points, fortune, target }
}

describe('payout / payoutResultOf', () => {
  test('reads the round score and target', () => {
    expect(payoutResultOf({ points: 400, fortune: 1.5 }, 1000)).toEqual(result(400, 1.5))
  })

  test('falls back to no points at the base fortune against no target', () => {
    expect(payoutResultOf(null, null)).toEqual({ points: 0, fortune: 1, target: 0 })
  })
})

describe('payout / buildAwards', () => {
  test('returns no awards below the first rung', () => {
    expect(buildAwards(result(200))).toEqual([])
  })

  test('returns no awards without a target', () => {
    expect(buildAwards(result(500, 1, 0))).toEqual([])
  })

  test('pays the reached rung as the one award, with its percent', () => {
    expect(buildAwards(result(500))).toEqual([
      { key: 'study.score_ladder', amount: 4, params: { percent: 50 } }
    ])
  })

  test('scores points times fortune against the ladder', () => {
    expect(buildAwards(result(1000, 1.5))).toEqual([
      { key: 'study.score_ladder', amount: 20, params: { percent: 150 } }
    ])
  })

  test('rounds the rung percent to a whole number', () => {
    const [award] = buildAwards(result(1100))

    expect(award.params.percent).toBe(110)
  })
})

describe('payout / rowLabelOf', () => {
  test('the score ladder reads its own row label', () => {
    expect(rowLabelOf('study.score_ladder')).toBe('session-payout.award-row.score-ladder-label')
  })
})

describe('payout / totalEarned', () => {
  test('sums the award amounts', () => {
    expect(totalEarned(buildAwards(result(1250)))).toBe(15)
  })

  test('is 0 with no awards', () => {
    expect(totalEarned([])).toBe(0)
  })
})

describe('payout / payoutMarks', () => {
  test('marks the target and the reached rung', () => {
    expect(payoutMarks(result(1250))).toEqual([
      { at: 1, label: '1,000' },
      { at: 1.25, label: '125%' }
    ])
  })

  test('marks only the target when the rung is the target itself', () => {
    expect(payoutMarks(result(1000))).toEqual([{ at: 1, label: '1,000' }])
  })

  test('marks only the target below the first rung', () => {
    expect(payoutMarks(result(100))).toEqual([{ at: 1, label: '1,000' }])
  })

  test('marks a rung short of the target too', () => {
    expect(payoutMarks(result(750))).toEqual([
      { at: 1, label: '1,000' },
      { at: 0.75, label: '75%' }
    ])
  })

  test('marks nothing without a target', () => {
    expect(payoutMarks(result(500, 1, 0))).toEqual([])
  })
})

describe('payout / constants', () => {
  test('the ladder span reaches the top rung', () => {
    expect(LADDER_SPAN).toBe(1.5)
  })

  test('no loot is an empty list', () => {
    expect(NO_LOOT).toEqual([])
  })
})
