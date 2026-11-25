import { describe, expect, test } from 'vite-plus/test'
import { sessionBonusRule } from '@shared/rewards/rules/catalog/study/session-bonus.ts'
import { E1, ev, finished, rated } from '../../../fixtures.js'

const FIN = ev(finished(E1))

function cards(count, difficulty, rating = 3) {
  return Array.from({ length: count }, (_, i) =>
    ev(rated(`c${i}-${difficulty}`, `c${i}`, 's1', rating, difficulty))
  )
}

function bonus(events) {
  return sessionBonusRule.apply([...events, FIN])
}

const BONUS = (amount) => [{ occasion: 'session:s1', amount }]

describe('sessionBonusRule', () => {
  test('triggers on session end, reads ratings and the end, bucketed by session', () => {
    expect(sessionBonusRule.key).toBe('study.session_completion_bonus')
    expect(sessionBonusRule.triggers).toEqual(['session.finished'])
    expect(sessionBonusRule.inputs).toEqual(['card.rated', 'session.finished'])
    expect(sessionBonusRule.bucket({ session_id: 's1' })).toBe('session:s1')
  })

  test('pays nothing until the session has finished', () => {
    expect(sessionBonusRule.apply(cards(5, 10))).toEqual([])
  })

  test('sums (difficulty - 1) / 9 over first passes, scaled by 0.2, as whole clips', () => {
    expect(bonus(cards(5, 10))).toEqual(BONUS(1000))
  })

  test('floors to whole clips', () => {
    expect(bonus(cards(12, 10))).toEqual(BONUS(2000))
  })

  test('uses a card difficulty from its first pass, not a later rating', () => {
    const events = [
      ev(rated('a-fail', 'a', 's1', 1, 10)),
      ...cards(4, 10),
      ev(rated('a-pass', 'a', 's1', 3, 10)),
      ev(rated('a-later', 'a', 's1', 3, 1))
    ]

    expect(bonus(events)).toEqual(BONUS(1000))
  })

  test('a brand-new card at difficulty 0 adds nothing', () => {
    expect(bonus(cards(5, 0))).toEqual([])
  })

  test('a finished session with no passing card earns nothing', () => {
    expect(bonus(cards(2, 10, 1))).toEqual([])
    expect(bonus([])).toEqual([])
  })

  test('a bonus that floors to 0 earns nothing', () => {
    expect(bonus(cards(1, 10))).toEqual([])
  })

  test('15 cards at difficulty 4 land exactly on one whole clip', () => {
    expect(bonus(cards(15, 4))).toEqual(BONUS(1000))
  })

  test('15 cards just under difficulty 4 stay below the clip boundary', () => {
    expect(bonus(cards(15, 3.9999))).toEqual([])
  })

  test('float4 difficulties from a Postgres real column pay on the boundary', () => {
    expect(bonus(cards(50, Math.fround(1.9)))).toEqual(BONUS(1000))
  })
})
