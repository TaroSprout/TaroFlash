import { describe, test, expect } from 'vite-plus/test'
import { dealSfx, payoutLabelOf } from '@/components/rewards/session-payout/payout'

describe('payout / payoutLabelOf', () => {
  test('the session score reads its own card label', () => {
    expect(payoutLabelOf('study.score_ladder')).toBe('session-payout.session-score-card-label')
  })

  test('the round clear reads the round cleared label', () => {
    expect(payoutLabelOf('study.round_cleared')).toBe(
      'session-payout.award-row.round-cleared-label'
    )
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
