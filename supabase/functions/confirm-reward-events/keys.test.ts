import { assertEquals } from '@std/assert'
import { isRewardKey, isRuleKey, toPaid } from './keys.ts'

const EVENT_ID = '11111111-1111-4111-8111-111111111111'

Deno.test('isRuleKey accepts only known rule keys', () => {
  assertEquals(isRuleKey('study.card_passed'), true)
  assertEquals(isRuleKey('study.session_completion_bonus'), true)
  assertEquals(isRuleKey('session_base'), false)
})

Deno.test('isRewardKey accepts the session and card-pass shapes only', () => {
  assertEquals(isRewardKey('session:s1'), true)
  assertEquals(isRewardKey('session:s1:card:c1'), true)
  assertEquals(isRewardKey('s1'), false)
  assertEquals(isRewardKey('session:'), false)
  assertEquals(isRewardKey('session:s1:card'), false)
  assertEquals(isRewardKey('card:c1'), false)
})

Deno.test('toPaid keeps rows with a known rule and a valid occasion', () => {
  const rows = [
    {
      event_id: EVENT_ID,
      rule_key: 'study.card_passed',
      occasion: 'session:s1:card:c1',
      amount: 200
    },
    {
      event_id: EVENT_ID,
      rule_key: 'study.session_completion_bonus',
      occasion: 'session:s1',
      amount: 1000
    }
  ]

  assertEquals(toPaid(rows), rows)
})

Deno.test('toPaid drops a null occasion, an unknown rule, and a malformed occasion', () => {
  const rows = [
    { event_id: EVENT_ID, rule_key: 'study.card_passed', occasion: null, amount: 200 },
    { event_id: EVENT_ID, rule_key: 'session_base', occasion: 'session:s1', amount: 200 },
    { event_id: EVENT_ID, rule_key: 'study.card_passed', occasion: 'b5700000', amount: 200 }
  ]

  assertEquals(toPaid(rows), [])
})
