import type { RuleKey } from '@shared/rewards/keys/index.ts'
import { cardPassedRule } from '@shared/rewards/rules/catalog/study/card-passed.ts'
import { sessionBonusRule } from '@shared/rewards/rules/catalog/study/session-bonus.ts'
import type { EngineRule } from './rule.ts'

type RuleRegistry = { [Key in RuleKey]: EngineRule & { key: Key } }

const BY_KEY = {
  'study.card_passed': cardPassedRule,
  'study.session_completion_bonus': sessionBonusRule
} satisfies RuleRegistry

export const RULES = Object.values(BY_KEY)
