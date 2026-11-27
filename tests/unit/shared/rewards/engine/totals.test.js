import { describe, expect, test } from 'vite-plus/test'
import { bucketTotals } from '@shared/rewards'
import { E1, E2, E3, landedRow } from '../fixtures.js'

const BONUS = 'study.session_completion_bonus'

describe('bucketTotals', () => {
  test('is empty for no payouts', () => {
    expect(bucketTotals([])).toEqual({})
  })

  test('sums amounts per rule key', () => {
    const totals = bucketTotals([
      landedRow(E1, 'c1', 's1', 0),
      landedRow(E2, 'c2', 's1', 200),
      { ...landedRow(E3, 'c3', 's1', 400), rule_key: BONUS, amount: 1000 }
    ])

    expect(totals['study.card_passed'].amount).toBe(400)
    expect(totals[BONUS].amount).toBe(1000)
  })

  test('counts a paperclip for the payout that crosses a whole one', () => {
    expect(bucketTotals([landedRow(E1, 'c1', 's1', 4900)])).toEqual({
      'study.card_passed': { amount: 200, clips: 1 }
    })
  })

  test('counts no paperclip for a payout that stays within one', () => {
    expect(bucketTotals([landedRow(E1, 'c1', 's1', 4100)])).toEqual({
      'study.card_passed': { amount: 200, clips: 0 }
    })
  })

  test('adds clips across payouts of one rule from their own before', () => {
    const totals = bucketTotals([landedRow(E1, 'c1', 's1', 800), landedRow(E2, 'c2', 's1', 1000)])

    expect(totals['study.card_passed']).toEqual({ amount: 400, clips: 1 })
  })
})
