import { describe, expect, test } from 'vite-plus/test'
import { RULE_KEYS, STUDY_RULE_KEYS } from '@shared/rewards/keys/rule-keys.ts'
import { RULES } from '@shared/rewards/rules/registry.ts'

const byName = (a, b) => a.localeCompare(b)

describe('RULES', () => {
  test('covers exactly RULE_KEYS', () => {
    expect(RULES.map(({ key }) => key).sort(byName)).toEqual([...RULE_KEYS].sort(byName))
  })

  test('registers every study rule key', () => {
    const study = RULES.map(({ key }) => key).filter((name) => name.startsWith('study.'))

    expect(study.sort(byName)).toEqual([...STUDY_RULE_KEYS].sort(byName))
  })
})
