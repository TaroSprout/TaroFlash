import type { EventType, RewardEvent } from '@shared/rewards/internal/registry/events.ts'
import type { RewardKey } from '@shared/rewards/internal/registry/keys.ts'
import type { BucketEvents, EngineRule, Grant, Paid } from '@shared/rewards/types.ts'

export type RewardEngine = {
  bucketsFor: (event: RewardEvent) => RewardKey[]
  evaluate: (event: RewardEvent, buckets: BucketEvents, paid: readonly Paid[]) => Grant[]
}

function grantKey({ rule_key, occasion }: Pick<Grant, 'rule_key' | 'occasion'>): string {
  return `${rule_key}\u0000${occasion}`
}

function withEvent(events: readonly RewardEvent[], event: RewardEvent): RewardEvent[] {
  if (events.some(({ id }) => id === event.id)) return [...events]

  return [...events, event]
}

function rulesTouching(rules: readonly EngineRule[], type: EventType): EngineRule[] {
  return rules.filter((rule) => rule.triggers.includes(type) || rule.inputs.includes(type))
}

function runRule(rule: EngineRule, event: RewardEvent, buckets: BucketEvents): Grant[] {
  const bucket = rule.bucket(event.payload)
  const held = withEvent(buckets[bucket] ?? [], event)
  const inputs = held.filter(({ type }) => rule.inputs.includes(type))

  return rule.apply(inputs).map((award) => ({ rule_key: rule.key, ...award }))
}

export function createEngine(rules: readonly EngineRule[]): RewardEngine {
  function bucketsFor(event: RewardEvent): RewardKey[] {
    const names = rulesTouching(rules, event.type).map((rule) => rule.bucket(event.payload))

    return [...new Set(names)]
  }

  function evaluate(event: RewardEvent, buckets: BucketEvents, paid: readonly Paid[]): Grant[] {
    const paidKeys = paid.map(grantKey)
    const already = new Set(paidKeys)
    const triggered = rules.filter((rule) => rule.triggers.includes(event.type))
    const grants = triggered.flatMap((rule) => runRule(rule, event, buckets))

    return grants.filter((grant) => {
      const key = grantKey(grant)

      return !already.has(key)
    })
  }

  return { bucketsFor, evaluate }
}
