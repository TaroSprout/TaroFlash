import type { EventOf, EventType, RewardEvent } from '@shared/rewards/events/index.ts'
import type { RewardKey, RuleKey } from '@shared/rewards/keys/index.ts'

export type Award = {
  occasion: RewardKey
  amount: number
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

export function defineRule<const Key extends RuleKey, const Inputs extends EventType>(
  rule: RewardRule<Inputs, Key>
): RewardRule<Inputs, Key> {
  return rule
}
