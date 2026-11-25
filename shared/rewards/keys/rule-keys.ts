export const STUDY_RULE_KEYS = ['study.card_passed', 'study.session_completion_bonus'] as const

export const RULE_KEYS = [...STUDY_RULE_KEYS] as const

export type RuleKey = (typeof RULE_KEYS)[number]

const RULE_KEY_SET: ReadonlySet<string> = new Set(RULE_KEYS)

export function isRuleKey(value: string): value is RuleKey {
  return RULE_KEY_SET.has(value)
}
