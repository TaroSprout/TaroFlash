import type { RuleKey } from '@shared/rewards/internal/registry/rules.ts'
import type { EngineRule } from '@shared/rewards/types.ts'
import { cardPassedRule } from '@shared/rewards/internal/rules/study/card-passed.ts'
import { sessionBonusRule } from '@shared/rewards/internal/rules/study/session-bonus.ts'

type RuleRegistry = { [Key in RuleKey]: EngineRule & { key: Key } }

const BY_KEY = {
  'study.card_passed': cardPassedRule,
  'study.session_completion_bonus': sessionBonusRule
} satisfies RuleRegistry

export const RULES = Object.values(BY_KEY)
