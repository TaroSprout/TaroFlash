import { describe, test, expect } from 'vite-plus/test'
import {
  bankedClips,
  POINTS_PER_CLIP,
  POINTS_PER_PASS,
  REWARDS,
  sessionScore,
  sessionPlayOccasion,
  sessionScoreOccasion,
  sessionSpendOccasion
} from '@shared/rewards'

describe('study rewards', () => {
  test('a session score starts at a base fortune of one', () => {
    expect(sessionScore).toEqual({
      key: 'study.session_score',
      base_fortune: 1
    })
  })

  test('a full-weight pass is worth 20 points, and 100 points make a clip', () => {
    expect(POINTS_PER_PASS).toBe(20)
    expect(POINTS_PER_CLIP).toBe(100)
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
    [{ points: 0, fortune: 1 }, 0],
    [{ points: 80, fortune: 1 }, 0],
    [{ points: 100, fortune: 1 }, 1],
    [{ points: 320, fortune: 1 }, 3],
    [{ points: 60, fortune: 2 }, 1]
  ])('floors points × fortune ÷ 100 for %o', (score, banked) => {
    expect(bankedClips(score)).toBe(banked)
  })

  test.each([
    [[1, 1, 1, 1, 1], 1],
    [[0.5, 0.25], 1.1],
    [[1, 1, 1, 1, 0.5, 0.5], 1.2],
    [[0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4], 1]
  ])('banks the same clips as the old fifth-of-a-clip sum for weights %o', (weights, fortune) => {
    const points = weights.reduce((sum, weight) => sum + weight * POINTS_PER_PASS, 0)
    const clip_sum = weights.reduce((sum, weight) => sum + weight * 0.2, 0)

    expect(bankedClips({ points, fortune })).toBe(Math.floor(clip_sum * fortune + 1e-9))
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
