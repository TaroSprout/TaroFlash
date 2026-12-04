import { describe, test, expect } from 'vite-plus/test'
import {
  bankedClips,
  REWARDS,
  sessionScore,
  sessionPlayOccasion,
  sessionScoreOccasion,
  sessionSpendOccasion
} from '@shared/rewards'

describe('study rewards', () => {
  test('a session score pays a fifth of a clip per pass at a base fortune of one', () => {
    expect(sessionScore).toEqual({
      key: 'study.session_score',
      clips_per_pass: 0.2,
      base_fortune: 1
    })
  })

  test('REWARDS lists every study reward', () => {
    expect(REWARDS).toEqual([sessionScore])
  })

  test('every reward has a unique key', () => {
    const keys = REWARDS.map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('sessionScoreOccasion', () => {
  test('names the session it scores', () => {
    expect(sessionScoreOccasion('s1')).toBe('session:s1:score')
  })
})

describe('sessionSpendOccasion', () => {
  test('names the session it spends in, apart from its score', () => {
    expect(sessionSpendOccasion('s1')).toBe('session:s1:spend')
    expect(sessionSpendOccasion('s1')).not.toBe(sessionScoreOccasion('s1'))
  })
})

describe('bankedClips', () => {
  test.each([
    [{ base: 0, fortune: 1 }, 0],
    [{ base: 0.8, fortune: 1 }, 0],
    [{ base: 1, fortune: 1 }, 1],
    [{ base: 3.2, fortune: 1 }, 3],
    [{ base: 0.6, fortune: 2 }, 1]
  ])('floors base × fortune for %o', (score, banked) => {
    expect(bankedClips(score)).toBe(banked)
  })
})

describe('sessionPlayOccasion', () => {
  test('names the session, the play and the charge', () => {
    expect(sessionPlayOccasion('s1', 0, 0)).toBe('session:s1:play:0:0')
  })

  test('gives each play and each charge its own occasion', () => {
    const occasions = [
      sessionPlayOccasion('s1', 0, 0),
      sessionPlayOccasion('s1', 0, 1),
      sessionPlayOccasion('s1', 1, 0),
      sessionSpendOccasion('s1')
    ]

    expect(new Set(occasions).size).toBe(occasions.length)
  })
})
