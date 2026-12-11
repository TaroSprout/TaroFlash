import { describe, test, expect } from 'vite-plus/test'
import {
  difficultyFactor,
  FOIL_POINTS_FACTOR,
  HARD_CARD_DIFFICULTY,
  isHardCard,
  ladderClips,
  PASS_DIFFICULTY_FLOOR,
  passPoints,
  POINTS_PER_PASS,
  REWARDS,
  SCORE_LADDER,
  scoreLadder,
  scoreLadderOccasion,
  sessionPlayOccasion,
  sessionSpendOccasion
} from '@shared/rewards'

describe('study rewards', () => {
  test('the score ladder starts a round at a base fortune of one', () => {
    expect(scoreLadder).toEqual({
      key: 'study.score_ladder',
      base_fortune: 1
    })
  })

  test('a full-weight pass is worth 200 points', () => {
    expect(POINTS_PER_PASS).toBe(200)
  })

  test('the easiest pass keeps a quarter of its points', () => {
    expect(PASS_DIFFICULTY_FLOOR).toBe(0.25)
  })

  test('REWARDS lists every study reward', () => {
    expect(REWARDS).toEqual([scoreLadder])
  })

  test('every reward has a unique key', () => {
    const keys = REWARDS.map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('scoreLadderOccasion', () => {
  test('names the session it pays the ladder for', () => {
    expect(scoreLadderOccasion('s1')).toBe('session:s1:ladder')
  })
})

describe('sessionSpendOccasion', () => {
  test('names the session it spends in, apart from its ladder payout', () => {
    expect(sessionSpendOccasion('s1')).toBe('session:s1:spend')
    expect(sessionSpendOccasion('s1')).not.toBe(scoreLadderOccasion('s1'))
  })
})

describe('ladderClips', () => {
  test('climbs seven steps from a quarter of the target to half again past it', () => {
    expect(SCORE_LADDER).toEqual([
      { reach: 0.25, clips: 2 },
      { reach: 0.5, clips: 4 },
      { reach: 0.75, clips: 6 },
      { reach: 1, clips: 10 },
      { reach: 1.1, clips: 12 },
      { reach: 1.25, clips: 15 },
      { reach: 1.5, clips: 20 }
    ])
  })

  test.each([
    [249, 0],
    [250, 2],
    [499, 2],
    [500, 4],
    [749, 4],
    [750, 6],
    [999, 6],
    [1000, 10],
    [1099, 10],
    [1100, 12],
    [1249, 12],
    [1250, 15],
    [1499, 15],
    [1500, 20],
    [3000, 20]
  ])('a score of %d against a target of 1000 pays %d', (score, clips) => {
    expect(ladderClips({ score, target: 1000 })).toBe(clips)
  })

  test.each([
    [300, 2],
    [600, 4],
    [800, 6]
  ])('a failed round scoring %d of 1000 still pays %d', (score, clips) => {
    expect(ladderClips({ score, target: 1000 })).toBe(clips)
  })

  test('a round with no target pays nothing', () => {
    expect(ladderClips({ score: 0, target: 0 })).toBe(0)
    expect(ladderClips({ score: 500, target: 0 })).toBe(0)
  })

  test('a round that scores nothing pays nothing', () => {
    expect(ladderClips({ score: 0, target: 1000 })).toBe(0)
  })

  test('a score a float error short of a step still reaches it', () => {
    expect(ladderClips({ score: 3.3, target: 3 })).toBe(12)
  })

  test('pays only the highest step reached, never the sum of the steps', () => {
    const total = SCORE_LADDER.reduce((sum, step) => sum + step.clips, 0)

    expect(ladderClips({ score: 2000, target: 1000 })).toBe(20)
    expect(ladderClips({ score: 2000, target: 1000 })).not.toBe(total)
  })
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
