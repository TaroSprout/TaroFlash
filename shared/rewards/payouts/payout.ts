import { isFiniteNumber, isPlainObject, isString } from '@shared/guards.ts'
import { isRewardKey, isRuleKey, type RewardKey, type RuleKey } from '@shared/rewards/keys/index.ts'

export type Payout = {
  event_id: string
  rule_key: RuleKey
  occasion: RewardKey
  amount: number
}

export type LandedPayout = Payout & { before: number }

export function parsePayout(raw: unknown): Payout | null {
  if (!isPlainObject(raw)) return null

  const { event_id, rule_key, occasion, amount } = raw

  if (!isString(event_id) || !isString(rule_key) || !isString(occasion)) return null
  if (!isRuleKey(rule_key) || !isRewardKey(occasion) || !isFiniteNumber(amount)) return null

  return { event_id, rule_key, occasion, amount }
}

export function parseLandedPayout(raw: unknown): LandedPayout | null {
  const payout = parsePayout(raw)

  if (!payout || !isPlainObject(raw) || !isFiniteNumber(raw.before)) return null

  return { ...payout, before: raw.before }
}

export function payoutKey({ rule_key, occasion }: Payout): string {
  return `${rule_key}\u0000${occasion}`
}
