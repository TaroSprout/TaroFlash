import { clipsCrossed } from '@shared/currency/index.ts'
import type { RuleKey } from '@shared/rewards/keys/index.ts'
import type { LandedPayout } from '@shared/rewards/payouts/index.ts'

export type RuleTotal = {
  amount: number
  clips: number
}

export type BucketTotals = Partial<Record<RuleKey, RuleTotal>>

const NO_TOTAL: RuleTotal = { amount: 0, clips: 0 }

function addPayout(totals: BucketTotals, { rule_key, amount, before }: LandedPayout): BucketTotals {
  const total = totals[rule_key] ?? NO_TOTAL
  const clips = clipsCrossed(before, amount)

  return {
    ...totals,
    [rule_key]: { amount: total.amount + amount, clips: total.clips + clips }
  }
}

export function bucketTotals(payouts: readonly LandedPayout[]): BucketTotals {
  return payouts.reduce(addPayout, {})
}
