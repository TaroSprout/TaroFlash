import { describe, test, expect } from 'vite-plus/test'
import {
  bonusClips,
  cardHardness,
  cleanSweep,
  cleanSweepOccasion,
  FOIL_POINTS_FACTOR,
  HARD_CARD_RATING,
  hardnessRating,
  isHardCard,
  ladderClips,
  ladderRung,
  lapseRate,
  lastCard,
  lastCardOccasion,
  passPoints,
  passRisk,
  POINTS_PER_PASS,
  REWARDS,
  roundCleared,
  roundClearedClips,
  roundClearedOccasion,
  roundRecall,
  SCORE_LADDER,
  scoreLadder,
  scoreLadderOccasion,
  sessionPlayOccasion,
  sessionSpendOccasion,
  studyBonuses,
  synergy,
  synergyOccasion,
  synergyStep,
  TARGET_REACH
} from '@shared/rewards'

const resultOf = (score, target = 1000) => ({ score, target, cleared: score >= target })

const momentsAt = (clear_tier, changes = {}) => ({
  clear_tier,
  clean_sweep: false,
  last_card: false,
  best_synergy: 0,
  ...changes
})

describe('study rewards', () => {
  test('the score ladder starts a round at a base fortune of one', () => {
    expect(scoreLadder).toEqual({
      key: 'study.score_ladder',
      base_fortune: 1
    })
  })

  test('clearing a round pays ten clips plus three per clear tier', () => {
    expect(roundCleared).toEqual({
      key: 'study.round_cleared',
      base_clips: 10,
      clips_per_tier: 3
    })
  })

  test('a clean sweep pays a flat ten clips', () => {
    expect(cleanSweep).toEqual({ key: 'study.clean_sweep', clips: 10 })
  })

  test('a clean sweep pays once per session', () => {
    expect(cleanSweepOccasion('s1')).toBe('session:s1:clean-sweep')
  })

  test('a last card pays a flat five clips', () => {
    expect(lastCard).toEqual({ key: 'study.last_card', clips: 5 })
  })

  test('the safest pass on the easiest card is worth 50 points', () => {
    expect(POINTS_PER_PASS).toBe(50)
  })

  test('REWARDS lists every study reward', () => {
    expect(REWARDS).toEqual([scoreLadder, roundCleared, cleanSweep, lastCard, synergy])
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

describe('roundClearedOccasion', () => {
  test('names the session it pays the clear for, apart from its ladder payout', () => {
    expect(roundClearedOccasion('s1')).toBe('session:s1:cleared')
    expect(roundClearedOccasion('s1')).not.toBe(scoreLadderOccasion('s1'))
  })
})

describe('lastCardOccasion', () => {
  test('names the session it pays the last card for, apart from its clear', () => {
    expect(lastCardOccasion('s1')).toBe('session:s1:last-card')
    expect(lastCardOccasion('s1')).not.toBe(roundClearedOccasion('s1'))
  })
})

describe('synergyOccasion', () => {
  test('names the session it pays synergy for, apart from its last card', () => {
    expect(synergyOccasion('s1')).toBe('session:s1:synergy')
    expect(synergyOccasion('s1')).not.toBe(lastCardOccasion('s1'))
  })
})

describe('synergyStep', () => {
  test.each([
    [0, undefined],
    [1, undefined],
    [2, 2],
    [3, 4],
    [4, 6],
    [5, 6]
  ])('a best card with %d power-ups fired steps to %s clips', (best, clips) => {
    expect(synergyStep(best)?.clips).toBe(clips)
  })
})

describe('sessionSpendOccasion', () => {
  test('names the session it spends in, apart from its ladder payout', () => {
    expect(sessionSpendOccasion('s1')).toBe('session:s1:spend')
    expect(sessionSpendOccasion('s1')).not.toBe(scoreLadderOccasion('s1'))
  })
})

describe('ladderClips', () => {
  test('climbs three steps below the target and three past it, with no step at the target', () => {
    expect(SCORE_LADDER).toEqual([
      { reach: 0.25, clips: 2 },
      { reach: 0.5, clips: 4 },
      { reach: 0.75, clips: 6 },
      { reach: 1.1, clips: 2 },
      { reach: 1.25, clips: 5 },
      { reach: 1.5, clips: 10 }
    ])
    expect(SCORE_LADDER.map(({ reach }) => reach)).not.toContain(TARGET_REACH)
  })

  test.each([
    [249, 0],
    [250, 2],
    [499, 2],
    [500, 4],
    [749, 4],
    [750, 6],
    [999, 6],
    [1000, 0],
    [1099, 0],
    [1100, 2],
    [1249, 2],
    [1250, 5],
    [1499, 5],
    [1500, 10],
    [3000, 10]
  ])('a score of %d against a target of 1000 pays %d', (score, clips) => {
    expect(ladderClips(resultOf(score))).toBe(clips)
  })

  test('a cleared round never pays a below-target step', () => {
    expect(ladderClips(resultOf(1050))).toBe(0)
    expect(ladderClips(resultOf(1050))).not.toBe(6)
  })

  test('a failed round never pays an overshoot step', () => {
    expect(ladderClips({ score: 1200, target: 1000, cleared: false })).toBe(6)
  })

  test('a round with no target pays nothing', () => {
    expect(ladderClips({ score: 0, target: 0, cleared: true })).toBe(0)
    expect(ladderClips({ score: 500, target: 0, cleared: true })).toBe(0)
  })

  test('a round that scores nothing pays nothing', () => {
    expect(ladderClips(resultOf(0))).toBe(0)
  })

  test('a score a float error short of a step still reaches it', () => {
    expect(ladderClips(resultOf(3.3, 3))).toBe(2)
  })

  test('pays only the highest step reached, never the sum of the steps', () => {
    expect(ladderClips(resultOf(2000))).toBe(10)
  })
})

describe('ladderRung', () => {
  test.each([
    [249, undefined],
    [250, 0.25],
    [999, 0.75],
    [1000, undefined],
    [1099, undefined],
    [1100, 1.1],
    [1499, 1.25],
    [1500, 1.5],
    [3000, 1.5]
  ])('a score of %d against a target of 1000 reaches the %s rung', (score, reach) => {
    expect(ladderRung(resultOf(score))?.reach).toBe(reach)
  })

  test('hands back the whole rung, clips included', () => {
    expect(ladderRung(resultOf(1100))).toEqual({ reach: 1.1, clips: 2 })
  })

  test('reaches no rung with no target or no score', () => {
    expect(ladderRung({ score: 500, target: 0, cleared: true })).toBeUndefined()
    expect(ladderRung(resultOf(0))).toBeUndefined()
  })

  test('a score a float error short of a rung still reaches it', () => {
    expect(ladderRung(resultOf(3.3, 3))?.reach).toBe(1.1)
  })
})

describe('roundClearedClips', () => {
  test.each([
    [0, 10],
    [1, 13],
    [2, 16],
    [5, 25]
  ])('a clear at tier %d pays %d', (clear_tier, clips) => {
    expect(roundClearedClips(clear_tier)).toBe(clips)
  })
})

describe('bonusClips', () => {
  test('sums the bonuses clips', () => {
    const bonuses = [
      { key: roundCleared.key, clips: 10 },
      { key: scoreLadder.key, clips: 5, reach: 1.25 }
    ]

    expect(bonusClips(bonuses)).toBe(15)
  })

  test('is 0 with no bonuses', () => {
    expect(bonusClips([])).toBe(0)
  })
})

describe('studyBonuses', () => {
  test.each([
    [1000, 10],
    [1100, 12],
    [1250, 15],
    [1500, 20],
    [750, 6]
  ])('a tier 0 round scoring %d of 1000 pays %d in all', (score, total) => {
    const bonuses = studyBonuses(resultOf(score), momentsAt(0))

    expect(bonuses.reduce((sum, { clips }) => sum + clips, 0)).toBe(total)
  })

  test('a cleared round pays the clear first, then the overshoot step', () => {
    expect(studyBonuses(resultOf(1100), momentsAt(0))).toEqual([
      { key: 'study.round_cleared', clips: 10 },
      { key: 'study.score_ladder', clips: 2, reach: 1.1 }
    ])
  })

  test('a round cleared short of the first overshoot step pays the clear alone', () => {
    expect(studyBonuses(resultOf(1050), momentsAt(0))).toEqual([
      { key: 'study.round_cleared', clips: 10 }
    ])
  })

  test('a missed round pays only its below-target step', () => {
    expect(studyBonuses(resultOf(750), momentsAt(0))).toEqual([
      { key: 'study.score_ladder', clips: 6, reach: 0.75 }
    ])
  })

  test('the clear grows with the clear tier', () => {
    expect(studyBonuses(resultOf(1000), momentsAt(1))).toEqual([
      { key: 'study.round_cleared', clips: 13 }
    ])
    expect(studyBonuses(resultOf(1000), momentsAt(2))).toEqual([
      { key: 'study.round_cleared', clips: 16 }
    ])
  })

  test('a clear a float error short of the target is not a clear', () => {
    expect(
      studyBonuses({ score: 999.9999999999, target: 1000, cleared: false }, momentsAt(0))
    ).toEqual([{ key: 'study.score_ladder', clips: 6, reach: 0.75 }])
  })

  test('a cleared round pays its last card after the ladder', () => {
    expect(studyBonuses(resultOf(1100), momentsAt(0, { last_card: true }))).toEqual([
      { key: 'study.round_cleared', clips: 10 },
      { key: 'study.score_ladder', clips: 2, reach: 1.1 },
      { key: 'study.last_card', clips: 5 }
    ])
  })

  test('a missed round never pays its last card', () => {
    const bonuses = studyBonuses(resultOf(750), momentsAt(0, { last_card: true }))

    expect(bonuses.map(({ key }) => key)).not.toContain('study.last_card')
  })

  test('synergy pays last, on a missed round too', () => {
    expect(studyBonuses(resultOf(750), momentsAt(0, { best_synergy: 3 }))).toEqual([
      { key: 'study.score_ladder', clips: 6, reach: 0.75 },
      { key: 'study.synergy', clips: 4, count: 3 }
    ])
  })

  test('a clean sweep short of the target pays the clear, the sweep, and its below-target step', () => {
    expect(studyBonuses(resultOf(750), momentsAt(1, { clean_sweep: true }))).toEqual([
      { key: 'study.round_cleared', clips: 13 },
      { key: 'study.clean_sweep', clips: 10 },
      { key: 'study.score_ladder', clips: 6, reach: 0.75 }
    ])
  })

  test('a clean sweep past the target pays the sweep after the clear', () => {
    expect(studyBonuses(resultOf(1100), momentsAt(0, { clean_sweep: true }))).toEqual([
      { key: 'study.round_cleared', clips: 10 },
      { key: 'study.clean_sweep', clips: 10 },
      { key: 'study.score_ladder', clips: 2, reach: 1.1 }
    ])
  })

  test('a clean sweep that crosses the target on its last card pays the last card too', () => {
    const moments = momentsAt(0, { clean_sweep: true, last_card: true })

    expect(studyBonuses(resultOf(1000), moments)).toEqual([
      { key: 'study.round_cleared', clips: 10 },
      { key: 'study.clean_sweep', clips: 10 },
      { key: 'study.last_card', clips: 5 }
    ])
  })

  test('a clean sweep short of the target never pays the last card', () => {
    const moments = momentsAt(0, { clean_sweep: true, last_card: true })
    const bonuses = studyBonuses(resultOf(750), moments)

    expect(bonuses.map(({ key }) => key)).not.toContain('study.last_card')
  })

  test('a round with no target pays nothing, even though it counts as cleared', () => {
    expect(studyBonuses({ score: 0, target: 0, cleared: true }, momentsAt(0))).toEqual([])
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
