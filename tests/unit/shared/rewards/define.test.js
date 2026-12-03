import { describe, test, expect } from 'vite-plus/test'
import { defineReward, occasion } from '@shared/rewards'

describe('defineReward', () => {
  test('returns the reward it was given', () => {
    const reward = { key: 'study.example' }

    expect(defineReward(reward)).toBe(reward)
  })

  test("keeps the reward's own fields", () => {
    const reward = { key: 'study.example', clips_per_pass: 0.5 }

    expect(defineReward(reward)).toEqual({ key: 'study.example', clips_per_pass: 0.5 })
  })
})

describe('occasion', () => {
  test('joins its parts with a colon', () => {
    expect(occasion('session', 's1', 'passes', 5)).toBe('session:s1:passes:5')
  })

  test('returns a single part as is', () => {
    expect(occasion('session')).toBe('session')
  })
})
