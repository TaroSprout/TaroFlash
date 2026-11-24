import type { EventOf, EventType, RewardEvent } from '@shared/rewards/internal/registry/events.ts'
import type { RewardKey } from '@shared/rewards/internal/registry/keys.ts'
import type { RuleKey } from '@shared/rewards/internal/registry/rules.ts'

export type { RewardEvent } from '@shared/rewards/internal/registry/events.ts'

export type Award = {
  occasion: RewardKey
  amount: number
}

export type Grant = Award & {
  rule_key: RuleKey
}

export type Paid = Grant & {
  event_id: string
}

export type RewardState = {
  balance: number
  remainder: number
}

export type RewardRule<Inputs extends EventType = EventType, Key extends RuleKey = RuleKey> = {
  key: Key
  triggers: readonly NoInfer<Inputs>[]
  inputs: readonly Inputs[]
  bucket: (payload: EventOf<Inputs>['payload']) => RewardKey
  apply: (events: EventOf<Inputs>[]) => Award[]
}

export type EngineRule = {
  key: RuleKey
  triggers: readonly EventType[]
  inputs: readonly EventType[]
  bucket(payload: RewardEvent['payload']): RewardKey
  apply(events: RewardEvent[]): Award[]
}

export type BucketEvents = Partial<Record<RewardKey, readonly RewardEvent[]>>
