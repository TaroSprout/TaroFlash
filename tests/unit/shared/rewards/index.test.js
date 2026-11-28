import { describe, test, expect } from 'vite-plus/test'
import { REWARDS, closeCall, hotStreak, passClip } from '@shared/rewards'

describe('study rewards', () => {
  test('a pass clip is worth one clip, capped at one', () => {
    expect(passClip).toEqual({ key: 'study.pass_clip', amount: 1, cap: 1 })
  })

  test('a close call is worth one clip, capped at one', () => {
    expect(closeCall).toEqual({ key: 'study.close_call', amount: 1, cap: 1 })
  })

  test('a hot streak is worth one clip, capped at one', () => {
    expect(hotStreak).toEqual({ key: 'study.hot_streak', amount: 1, cap: 1 })
  })

  test('REWARDS lists every study reward', () => {
    expect(REWARDS).toEqual([passClip, closeCall, hotStreak])
  })

  test('every reward has a unique key and a positive cap', () => {
    const keys = REWARDS.map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
    expect(REWARDS.every(({ cap }) => cap > 0)).toBe(true)
  })
})
