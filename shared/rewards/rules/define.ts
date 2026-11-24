import type { EventType } from '@shared/rewards/registry/events.ts'
import type { RuleKey } from '@shared/rewards/registry/rules.ts'
import type { RewardRule } from '@shared/rewards/types.ts'

export function defineRule<const Key extends RuleKey, const Inputs extends EventType>(
  rule: RewardRule<Inputs, Key>
): RewardRule<Inputs, Key> {
  return rule
}
