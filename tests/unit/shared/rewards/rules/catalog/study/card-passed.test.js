import { describe, expect, test } from 'vite-plus/test'
import { cardPassedRule } from '@shared/rewards/rules/catalog/study/card-passed.ts'
import { E1, E2, ev, rated } from '../../../fixtures.js'

describe('cardPassedRule', () => {
  test('triggers on and reads card ratings, bucketed by session', () => {
    expect(cardPassedRule.key).toBe('study.card_passed')
    expect(cardPassedRule.triggers).toEqual(['card.rated'])
    expect(cardPassedRule.inputs).toEqual(['card.rated'])
    expect(cardPassedRule.bucket({ session_id: 's1' })).toBe('session:s1')
  })

  test('a first pass earns 200 thousandths on the card occasion', () => {
    expect(cardPassedRule.apply([ev(rated(E1, 'c1'))])).toEqual([
      { occasion: 'session:s1:card:c1', amount: 200 }
    ])
  })

  test.each([2, 3, 4])('rating %s counts as a pass', (rating) => {
    expect(cardPassedRule.apply([ev(rated(E1, 'c1', 's1', rating))])).toHaveLength(1)
  })

  test('an Again earns nothing', () => {
    expect(cardPassedRule.apply([ev(rated(E1, 'c1', 's1', 1))])).toEqual([])
  })

  test('a fail then a pass earns once, on the pass', () => {
    const events = [ev(rated(E1, 'c1', 's1', 1)), ev(rated(E2, 'c1', 's1', 4))]

    expect(cardPassedRule.apply(events)).toEqual([{ occasion: 'session:s1:card:c1', amount: 200 }])
  })

  test('a pass then a fail keeps the earlier award', () => {
    const events = [ev(rated(E1, 'c1', 's1', 3)), ev(rated(E2, 'c1', 's1', 1))]

    expect(cardPassedRule.apply(events)).toEqual([{ occasion: 'session:s1:card:c1', amount: 200 }])
  })
})
