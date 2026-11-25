import {
  eventsIn,
  type BucketedHistory,
  type EventWithBuckets,
  type RewardEvent
} from '@shared/rewards/events/index.ts'
import type { RewardKey } from '@shared/rewards/keys/index.ts'
import type { Payout } from '@shared/rewards/payouts/index.ts'
import type { Award, EngineRule } from './rule.ts'

type PayoutRequest = {
  history: BucketedHistory
  event: RewardEvent
}

function isTriggeredBy(rule: EngineRule, event: RewardEvent): boolean {
  return rule.triggers.includes(event.type)
}

function readsEvent(rule: EngineRule, event: RewardEvent): boolean {
  return isTriggeredBy(rule, event) || rule.inputs.includes(event.type)
}

function bucketOf(rule: EngineRule, event: RewardEvent): RewardKey {
  return rule.bucket(event.payload)
}

function inputsFrom(rule: EngineRule, events: readonly RewardEvent[]): RewardEvent[] {
  return events.filter(({ type }) => rule.inputs.includes(type))
}

function awardsFrom(rule: EngineRule, inputs: RewardEvent[]): Award[] {
  return rule.apply(inputs)
}

function payoutFor(rule: EngineRule, event: RewardEvent): (award: Award) => Payout {
  return (award) => ({ event_id: event.id, rule_key: rule.key, ...award })
}

function runRule({ history, event }: PayoutRequest): (rule: EngineRule) => Payout[] {
  return (rule) => {
    const bucket = bucketOf(rule, event)
    const bucketEvents = eventsIn(history, bucket)
    const inputs = inputsFrom(rule, bucketEvents)
    const awards = awardsFrom(rule, inputs)
    const toPayout = payoutFor(rule, event)

    return awards.map(toPayout)
  }
}

export function ruleSet(rules: readonly EngineRule[]) {
  function bucketsOf(event: RewardEvent): RewardKey[] {
    const readers = rules.filter((rule) => readsEvent(rule, event))

    return readers.map((rule) => bucketOf(rule, event))
  }

  function bucketsFor(events: readonly RewardEvent[]): RewardKey[] {
    const names = events.flatMap(bucketsOf)
    const unique = new Set(names)

    return [...unique]
  }

  function assignBuckets(event: RewardEvent): EventWithBuckets {
    return { event, buckets: bucketsFor([event]) }
  }

  function payoutsFor(request: PayoutRequest): Payout[] {
    const triggered = rules.filter((rule) => isTriggeredBy(rule, request.event))
    const run = runRule(request)

    return triggered.flatMap(run)
  }

  return { assignBuckets, payoutsFor, bucketsFor }
}
