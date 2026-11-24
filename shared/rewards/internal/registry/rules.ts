export const STUDY_RULE_KEYS = ['study.card_passed', 'study.session_completion_bonus'] as const

export const RULE_KEYS = [...STUDY_RULE_KEYS] as const

export type RuleKey = (typeof RULE_KEYS)[number]
