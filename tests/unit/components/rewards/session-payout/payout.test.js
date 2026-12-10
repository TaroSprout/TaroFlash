import { describe, test, expect } from 'vite-plus/test'
import {
  buildAwards,
  dealSfx,
  payoutBalance,
  payoutLabelOf,
  totalEarned
} from '@/components/rewards/session-payout/payout'

describe('payout / buildAwards', () => {
  test('returns no awards for zero clips', () => {
    expect(buildAwards(0)).toEqual([])
  })

  test('returns the session clips as the one award', () => {
    const awards = buildAwards(3)

    expect(awards.map((a) => [a.key, a.amount])).toEqual([['study.session_score', 3]])
  })
})

describe('payout / payoutLabelOf', () => {
  test('the session score reads its own card label', () => {
    expect(payoutLabelOf('study.session_score')).toBe('session-payout.session-score-card-label')
  })
})

describe('payout / totals', () => {
  test('totalEarned sums the award amounts', () => {
    const awards = buildAwards(5)

    expect(totalEarned(awards)).toBe(5)
  })

  test('totalEarned is 0 with no awards', () => {
    expect(totalEarned([])).toBe(0)
  })
})

describe('payout / payoutBalance', () => {
  test('is null while the balance is unknown', () => {
    expect(payoutBalance(null, buildAwards(5))).toBeNull()
  })

  test('runs from the balance minus the award to the balance', () => {
    expect(payoutBalance(50, buildAwards(5))).toEqual({ before: 45, after: 50 })
  })

  test('starts at the balance when there are no awards', () => {
    expect(payoutBalance(50, [])).toEqual({ before: 50, after: 50 })
  })

  test('never starts below 0 when the award exceeds the balance', () => {
    expect(payoutBalance(2, buildAwards(5))).toEqual({ before: 0, after: 2 })
  })
})

describe('payout / dealSfx', () => {
  test('climbs one deal rung per step', () => {
    expect([0, 1, 2, 3, 4].map(dealSfx)).toEqual([
      'payout.deal-1',
      'payout.deal-2',
      'payout.deal-3',
      'payout.deal-4',
      'payout.deal-5'
    ])
  })

  test('clamps at the top rung', () => {
    expect(dealSfx(5)).toBe('payout.deal-5')
    expect(dealSfx(9)).toBe('payout.deal-5')
  })
})
