import { describe, test, expect } from 'vite-plus/test'
import {
  bankedClips,
  difficultyFactor,
  FOIL_POINTS_FACTOR,
  HARD_CARD_DIFFICULTY,
  isHardCard,
  PASS_DIFFICULTY_FLOOR,
  passPoints,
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

  test('a full-weight pass is worth 200 points, and 60 points make a clip', () => {
    expect(POINTS_PER_PASS).toBe(200)
    expect(POINTS_PER_CLIP).toBe(60)
  })

  test('the easiest pass keeps a quarter of its points', () => {
    expect(PASS_DIFFICULTY_FLOOR).toBe(0.25)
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
    [{ points: 59, fortune: 1 }, 0],
    [{ points: 60, fortune: 1 }, 1],
    [{ points: 100, fortune: 1 }, 1],
    [{ points: 320, fortune: 1 }, 5],
    [{ points: 40, fortune: 1.5 }, 1],
    [{ points: 60, fortune: 2 }, 2]
  ])('floors points × fortune ÷ 60 for %o', (score, banked) => {
    expect(bankedClips(score)).toBe(banked)
  })

  test.each([
    [[1, 1, 1], 1, 10],
    [[1, 1, 1, 1, 1], 1, 16],
    [[1, 1, 1, 1, 1, 1], 1, 20],
    [[0.5, 0.25], 1.1, 2],
    [[1, 1, 1, 1, 0.5, 0.5], 1.2, 20],
    [[0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4], 1, 17],
    [[0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3], 1, 10],
    [[0.3], 1, 1]
  ])(
    'banks a clip per 60 fortune-scaled points for weights %o at fortune %s',
    (weights, fortune, clips) => {
      const points = weights.reduce((sum, weight) => sum + weight * POINTS_PER_PASS, 0)

      expect(bankedClips({ points, fortune })).toBe(clips)
    }
  )
})

describe('difficultyFactor', () => {
  test.each([
    [1, 0.25],
    [4, 0.5],
    [5.5, 0.625],
    [7, 0.75],
    [10, 1]
  ])('scales linearly from the floor at difficulty %d', (difficulty, factor) => {
    expect(difficultyFactor(difficulty)).toBeCloseTo(factor)
  })

  test('the easiest card scores at the floor', () => {
    expect(difficultyFactor(1)).toBe(PASS_DIFFICULTY_FLOOR)
  })

  test('the hardest card scores in full', () => {
    expect(difficultyFactor(10)).toBe(1)
  })

  test('a card with no difficulty yet scores at the midpoint', () => {
    expect(difficultyFactor(undefined)).toBe(0.625)
  })

  test.each([
    [0, 0.25],
    [-3, 0.25],
    [11, 1],
    [42, 1]
  ])('clamps an out-of-range difficulty of %d', (difficulty, factor) => {
    expect(difficultyFactor(difficulty)).toBe(factor)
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

describe('passPoints', () => {
  test('scores a pass at its weight times its difficulty factor times the pass points', () => {
    expect(passPoints({ weight: 0.5, difficulty_factor: 0.25 })).toBe(0.5 * 0.25 * POINTS_PER_PASS)
  })

  test('scores a foil pass at the foil factor times the same plain pass', () => {
    const plain = { weight: 0.5, difficulty_factor: 0.25, foil: false }

    expect(passPoints({ ...plain, foil: true })).toBe(passPoints(plain) * FOIL_POINTS_FACTOR)
  })

  test('scores a forecast without foil as not foil', () => {
    const plain = { weight: 0.5, difficulty_factor: 0.25, foil: false }

    expect(passPoints({ weight: 0.5, difficulty_factor: 0.25 })).toBe(passPoints(plain))
  })
})

describe('isHardCard', () => {
  test('a card is hard from difficulty 7', () => {
    expect(HARD_CARD_DIFFICULTY).toBe(7)
  })

  test.each([
    [6.99, false],
    [7, true],
    [10, true],
    [1, false]
  ])('difficulty %s is hard: %s', (difficulty, hard) => {
    expect(isHardCard(difficulty)).toBe(hard)
  })

  test('a card with no difficulty yet is not hard', () => {
    expect(isHardCard(undefined)).toBe(false)
  })
})
