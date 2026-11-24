import { createEngine } from './engine.ts'
import { RULES } from '@shared/rewards/rules/index.ts'

export type {
  Award,
  BucketEvents,
  EngineRule,
  Grant,
  Paid,
  RewardEvent,
  RewardRule,
  RewardState
} from './types.ts'
export type { RewardEngine } from './engine.ts'
export type {
  CardPassKey,
  Key,
  KeyName,
  KeyParts,
  RewardKey,
  SessionKey
} from '@shared/rewards/registry/keys.ts'
export type { EventOf, EventType, PayloadOf } from '@shared/rewards/registry/events.ts'
export { EVENTS, isEvent } from '@shared/rewards/registry/events.ts'
export type { FieldKind } from '@shared/rewards/events/payload.ts'
export { createEngine } from './engine.ts'
export type { Id, IdKind } from '@shared/rewards/registry/ids.ts'
export { id, ID_KINDS } from '@shared/rewards/registry/ids.ts'
export { isRewardKey, key, KEYS } from '@shared/rewards/registry/keys.ts'
export type { RuleKey } from '@shared/rewards/registry/rules.ts'
export { RULE_KEYS, STUDY_RULE_KEYS } from '@shared/rewards/registry/rules.ts'
export { RULES } from '@shared/rewards/rules/index.ts'

export const { bucketsFor, evaluate } = createEngine(RULES)
