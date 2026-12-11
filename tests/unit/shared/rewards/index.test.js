import { describe, test, expect } from 'vite-plus/test'
import {
  cardHardness,
  FOIL_POINTS_FACTOR,
  HARD_CARD_RATING,
  hardnessRating,
  isHardCard,
  ladderClips,
  ladderRung,
  lapseRate,
  passPoints,
  passRisk,
  POINTS_PER_PASS,
  REWARDS,
  roundRecall,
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

  test('the safest pass on the easiest card is worth 50 points', () => {
    expect(POINTS_PER_PASS).toBe(50)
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

describe('ladderRung', () => {
  test.each([
    [249, undefined],
    [250, 0.25],
    [999, 0.75],
    [1000, 1],
    [1499, 1.25],
    [1500, 1.5],
    [3000, 1.5]
  ])('a score of %d against a target of 1000 reaches the %s rung', (score, reach) => {
    expect(ladderRung({ score, target: 1000 })?.reach).toBe(reach)
  })

  test('hands back the whole rung, clips included', () => {
    expect(ladderRung({ score: 1100, target: 1000 })).toEqual({ reach: 1.1, clips: 12 })
  })

  test('reaches no rung with no target or no score', () => {
    expect(ladderRung({ score: 500, target: 0 })).toBeUndefined()
    expect(ladderRung({ score: 0, target: 1000 })).toBeUndefined()
  })

  test('a score a float error short of a rung still reaches it', () => {
    expect(ladderRung({ score: 3.3, target: 3 })?.reach).toBe(1.1)
  })
})

describe('roundRecall', () => {
  test('keeps a known recall chance', () => {
    expect(roundRecall(0.8)).toBe(0.8)
  })

  test.each([[undefined], [Number.NaN]])(
    'counts an unknown recall of %s as even odds',
    (recall) => {
      expect(roundRecall(recall)).toBe(0.5)
    }
  )
})

describe('passRisk', () => {
  test.each([
    [1, 0],
    [0.95, 0],
    [0.625, 0.5],
    [0.3, 1],
    [0.1, 1]
  ])('a recall chance of %s carries a risk of %s', (recall, risk) => {
    expect(passRisk(recall)).toBeCloseTo(risk)
  })

  test('a new card counts as a 75% recall chance', () => {
    expect(passRisk(undefined)).toBeCloseTo(0.2 / 0.65)
  })
})

describe('lapseRate', () => {
  test('starts a never-reviewed card at the prior rate', () => {
    expect(lapseRate({ lapses: 0, reps: 0 })).toBeCloseTo(0.15)
  })

  test("smooths the card's own fails into the prior", () => {
    expect(lapseRate({ lapses: 2, reps: 6 })).toBeCloseTo(0.26)
  })
})

describe('cardHardness', () => {
  test.each([
    [0, 0, 0.25],
    [2, 6, 0.525],
    [0, 30, 0],
    [9, 8, 1]
  ])('%d lapses over %d reviews is a hardness of %s', (lapses, reps, hardness) => {
    expect(cardHardness({ lapses, reps })).toBeCloseTo(hardness)
  })
})

describe('hardnessRating', () => {
  test.each([
    [0, 1],
    [0.1, 1],
    [0.3, 2],
    [0.5, 3],
    [0.7, 4],
    [0.9, 5],
    [1, 5]
  ])('a hardness of %s rates %d', (hardness, rating) => {
    expect(hardnessRating(hardness)).toBe(rating)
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
  test('scores the safest pass on the easiest card at the pass points', () => {
    expect(passPoints({ risk: 0, hardness: 0 })).toBe(POINTS_PER_PASS)
  })

  test('scores the riskiest pass on the hardest card at three times the pass points', () => {
    expect(passPoints({ risk: 1, hardness: 1 })).toBe(3 * POINTS_PER_PASS)
  })

  test('adds the risk and hardness bonuses onto the pass points', () => {
    expect(passPoints({ risk: 0.5, hardness: 0.25 })).toBe(1.75 * POINTS_PER_PASS)
  })

  test('scores a foil pass at the foil factor times the same plain pass', () => {
    const plain = { risk: 0.5, hardness: 0.25, foil: false }

    expect(passPoints({ ...plain, foil: true })).toBe(passPoints(plain) * FOIL_POINTS_FACTOR)
  })

  test('scores a forecast without foil as not foil', () => {
    const plain = { risk: 0.5, hardness: 0.25, foil: false }

    expect(passPoints({ risk: 0.5, hardness: 0.25 })).toBe(passPoints(plain))
  })
})

describe('isHardCard', () => {
  test('a card is hard from a rating of 4', () => {
    expect(HARD_CARD_RATING).toBe(4)
  })

  test.each([
    [0, false],
    [0.5, false],
    [0.7, true],
    [1, true]
  ])('a hardness of %s is hard: %s', (hardness, hard) => {
    expect(isHardCard(hardness)).toBe(hard)
  })
})
