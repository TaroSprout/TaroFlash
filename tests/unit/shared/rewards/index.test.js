import { describe, test, expect } from 'vite-plus/test'
import { REWARDS, sessionScore } from '@shared/rewards'

describe('study rewards', () => {
  test('a session score has no static cap and no default amount', () => {
    expect(sessionScore).toEqual({ key: 'study.session_score', amount: 0 })
  })

  test('REWARDS lists every study reward', () => {
    expect(REWARDS).toEqual([sessionScore])
  })

  test('every reward has a unique key', () => {
    const keys = REWARDS.map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
  })
})
