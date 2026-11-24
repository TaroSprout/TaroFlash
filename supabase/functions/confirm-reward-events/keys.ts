import { isRewardKey, RULE_KEYS, type Paid, type RuleKey } from '@shared/rewards'

export type LedgerRow = {
  event_id: string
  rule_key: string
  occasion: string | null
  amount: number
}

const RULE_KEY_SET: ReadonlySet<string> = new Set(RULE_KEYS)

export function isRuleKey(value: string): value is RuleKey {
  return RULE_KEY_SET.has(value)
}

export function toPaid(rows: readonly LedgerRow[]): Paid[] {
  return rows.flatMap(({ event_id, rule_key, occasion, amount }) => {
    if (!occasion || !isRuleKey(rule_key) || !isRewardKey(occasion)) return []

    return [{ event_id, rule_key, occasion, amount }]
  })
}
