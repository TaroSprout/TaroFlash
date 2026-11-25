import { describe, expect, test } from 'vite-plus/test'
import { isRuleKey, RULE_KEYS, STUDY_RULE_KEYS } from '@shared/rewards/keys/rule-keys.ts'

describe('STUDY_RULE_KEYS', () => {
  test('names the card-passed and session-bonus rules', () => {
    expect([...STUDY_RULE_KEYS]).toEqual(['study.card_passed', 'study.session_completion_bonus'])
  })

  test('is part of RULE_KEYS', () => {
    expect(STUDY_RULE_KEYS.every((name) => RULE_KEYS.includes(name))).toBe(true)
  })
})

describe('isRuleKey', () => {
  test('accepts registered keys', () => {
    expect(isRuleKey('study.card_passed')).toBe(true)
    expect(isRuleKey('study.session_completion_bonus')).toBe(true)
  })

  test.each(['session_base', 'study.card_pased', '', 'toString'])('rejects %j', (value) => {
    expect(isRuleKey(value)).toBe(false)
  })
})
