import { describe, test, expect } from 'vite-plus/test'
import { REWARDS, cardPassed, sessionCompletionBonus } from '@shared/rewards'

describe('study rewards', () => {
  test('a card pass is worth one clip, capped at one', () => {
    expect(cardPassed).toEqual({ key: 'study.card_passed', amount: 1, cap: 1 })
  })

  test('the session bonus is capped at 100 clips', () => {
    expect(sessionCompletionBonus).toMatchObject({
      key: 'study.session_completion_bonus',
      cap: 100
    })
  })

  test('REWARDS lists every study reward', () => {
    expect(REWARDS).toEqual([cardPassed, sessionCompletionBonus])
  })

  test('every reward has a unique key and a positive cap', () => {
    const keys = REWARDS.map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
    expect(REWARDS.every(({ cap }) => cap > 0)).toBe(true)
  })
})
