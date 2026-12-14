import { describe, test, expect } from 'vite-plus/test'
import { answer, finish, startPowerUps } from '@shared/powerups'
import { passPoints } from '@shared/rewards'
import {
  answerRound,
  backfillRound,
  dealRound,
  endRound,
  equipRound,
  finishRound,
  historyOf,
  playRound,
  previewRound
} from '@/composables/study-session/round'
import {
  cardPoints,
  NO_PAYOUT,
  payoutOf,
  scoreCard,
  startScore
} from '@/composables/study-session/round-score'
import { clearTierOf, roundBonuses } from '@/composables/study-session/round-bonuses'
import { roundTarget } from '@/composables/study-session/round-target'
import { DEALT_CARD, dealtFor, testRound } from '@tests/fixtures/study-session'

const LEARNING_CARD = { ...DEALT_CARD, before_interval: 0 }

const HARD_CARD = { ...DEALT_CARD, risk: 0.5, hardness: 0.5, hard: true }

const FOIL_CARD = { ...DEALT_CARD, foil: true }

const CTX = { card_id: 1, pool: [2, 3] }

const PLAYED_OUT = { played_out: true }

const STOPPED = { played_out: false }

const SLOTTED = ['beginners_luck', 'steady_hand', 'hot_hand', 'redemption', 'grit']

function luckyRound(dealt = { 1: LEARNING_CARD, 2: DEALT_CARD }) {
  return testRound({ dealt, powerups: startPowerUps(['beginners_luck'], {}) })
}

function moonRound(card, moons, equipped = []) {
  return testRound({ dealt: { 1: card }, moons, powerups: startPowerUps(equipped, {}) })
}

function scoredPoints(round, passed = true) {
  return answerRound(round, { card_id: 1, passed }).round.score.points
}

function answeredRound(round, answers) {
  return answers.reduce((next, given) => answerRound(next, given).round, round)
}

function firedRound(firings, played = []) {
  const powerups = { ...startPowerUps([], {}), firings, played }

  return testRound({ powerups, target: 100 })
}

function firingsOn(card_id, count) {
  return SLOTTED.slice(0, count).map((key) => ({ card_id, key }))
}

function synergyOf(round) {
  return roundBonuses(round, PLAYED_OUT).find((bonus) => bonus.key === 'study.synergy')
}

describe('dealRound', () => {
  test('starts a fresh round over the dealt cards, targeted at the stage', () => {
    const dealt = { 1: DEALT_CARD, 2: { ...DEALT_CARD, risk: 0.5 } }

    expect(dealRound(dealt, { stage: 6, tier: 1, moons: [] })).toEqual({
      score: startScore(),
      answers: [],
      powerups: null,
      dealt,
      target: roundTarget(Object.values(dealt), 6),
      tier: 1,
      boss: true,
      moons: [],
      crossed_on: null,
      ending: null
    })
  })

  test('marks no boss on a stage between bosses', () => {
    const round = dealRound({ 1: DEALT_CARD }, { stage: 5, tier: 1, moons: [] })

    expect(round).toMatchObject({ tier: 1, boss: false })
  })

  test('sets the same target whatever moons the run holds', () => {
    const dealt = { 1: HARD_CARD, 2: FOIL_CARD }
    const plain = dealRound(dealt, { stage: 2, tier: 0, moons: [] })
    const raised = dealRound(dealt, { stage: 2, tier: 0, moons: ['eclipse', 'crescent'] })

    expect(raised.target).toBe(plain.target)
  })

  test('keeps the moons it was dealt when the list they came from changes', () => {
    const moons = ['eclipse', 'eclipse']
    const round = dealRound({ 1: HARD_CARD }, { stage: 1, tier: 0, moons })

    moons.push('crescent')

    expect(round.moons).toEqual(['eclipse', 'eclipse'])
  })
})

describe('backfillRound', () => {
  test('adds only the dealt cards the round is missing', () => {
    const held = { ...DEALT_CARD, foil: true }
    const round = testRound({ dealt: { 1: held }, target: 7 })
    const backfilled = backfillRound(round, { 1: DEALT_CARD, 2: DEALT_CARD })

    expect(backfilled.dealt).toEqual({ 1: held, 2: DEALT_CARD })
    expect(backfilled.target).toBe(7)
  })
})

describe('equipRound', () => {
  test('starts the power-ups with the loadout', () => {
    const equipped = equipRound(testRound(), {
      equipped: ['beginners_luck'],
      charges: { draw_again: 2 }
    })

    expect(equipped.powerups).toEqual(startPowerUps(['beginners_luck'], { draw_again: 2 }))
  })

  test('leaves a round that is already equipped as it was', () => {
    const round = luckyRound()

    expect(equipRound(round, { equipped: ['redemption'], charges: {} })).toBe(round)
  })
})

describe('answerRound', () => {
  test('pays nothing and keeps the round for a card that was never dealt', () => {
    const round = testRound({ dealt: dealtFor([1]) })

    expect(answerRound(round, { card_id: 9, passed: true })).toEqual({
      round,
      payout: NO_PAYOUT
    })
    expect(answerRound(round, { card_id: 9, passed: true }).round).toBe(round)
  })

  test('pays nothing and keeps the round for a card already answered', () => {
    const round = testRound({ dealt: dealtFor([1]), answers: [{ card_id: 1, passed: false }] })
    const answered = answerRound(round, { card_id: 1, passed: true })

    expect(answered.round).toBe(round)
    expect(answered.payout).toBe(NO_PAYOUT)
  })

  test('pays the pass points of a passed card into the score', () => {
    const round = testRound({ dealt: dealtFor([1]) })
    const { round: answered, payout } = answerRound(round, { card_id: 1, passed: true })
    const points = passPoints(DEALT_CARD)

    expect(payout).toEqual(payoutOf(points, []))
    expect(answered.score).toEqual({ ...startScore(), points })
  })

  test('pays no points for a failed card but still records the answer', () => {
    const round = testRound({ dealt: dealtFor([1]) })
    const { round: answered, payout } = answerRound(round, { card_id: 1, passed: false })

    expect(payout).toEqual(NO_PAYOUT)
    expect(answered.score).toEqual(startScore())
    expect(answered.answers).toEqual([{ card_id: 1, passed: false }])
  })

  test('folds the power-up firings into the score and carries the fired state', () => {
    const round = luckyRound()
    const scored = { ...LEARNING_CARD, card_id: 1, passed: true }
    const points = passPoints(LEARNING_CARD)
    const outcome = answer(round.powerups, { answer: scored, history: [], points })
    const { round: answered, payout } = answerRound(round, { card_id: 1, passed: true })

    expect(outcome.firings).not.toEqual([])
    expect(payout).toEqual(payoutOf(points, outcome.firings))
    expect(answered.score.fortune).toBeGreaterThan(startScore().fortune)
    expect(answered.powerups).toEqual(outcome.state)
  })

  test('appends each answer in the order given', () => {
    const round = testRound({ dealt: dealtFor([1, 2, 3]) })
    const answers = [
      { card_id: 2, passed: true },
      { card_id: 1, passed: false },
      { card_id: 3, passed: true }
    ]
    const answered = answers.reduce((next, given) => answerRound(next, given).round, round)

    expect(answered.answers).toEqual(answers)
  })

  test('marks the pass that takes the score from below the target to it', () => {
    const target = passPoints(DEALT_CARD) * 2
    const round = testRound({ dealt: dealtFor([1, 2, 3]), target })
    const once = answeredRound(round, [{ card_id: 1, passed: true }])
    const twice = answeredRound(once, [{ card_id: 2, passed: true }])

    expect(once.crossed_on).toBeNull()
    expect(twice.crossed_on).toBe(2)
  })

  test('keeps the crossing card once a later pass lifts the score further', () => {
    const target = passPoints(DEALT_CARD)
    const round = testRound({ dealt: dealtFor([1, 2]), target })
    const answered = answeredRound(round, [
      { card_id: 1, passed: true },
      { card_id: 2, passed: true }
    ])

    expect(answered.crossed_on).toBe(1)
  })

  test('marks no crossing on a round that starts at its target', () => {
    const round = testRound({ dealt: dealtFor([1]), target: 0 })

    expect(answeredRound(round, [{ card_id: 1, passed: true }]).crossed_on).toBeNull()
  })
})

describe('cardPoints', () => {
  test.each([
    ['plain', DEALT_CARD],
    ['hard', HARD_CARD],
    ['foil', FOIL_CARD]
  ])('prices a %s card at its pass points with no moons', (_, card) => {
    expect(cardPoints(card, [])).toBe(passPoints(card))
  })

  test('raises by moons before foil multiplies', () => {
    expect(cardPoints(FOIL_CARD, ['blue_moon'])).toBe(150)
  })

  test('adds eight crescents without losing a fraction', () => {
    const moons = Array.from({ length: 8 }, () => 'crescent')

    expect(cardPoints(DEALT_CARD, moons)).toBe(130)
  })
})

describe('payoutOf', () => {
  const FIRINGS = [
    { key: 'steady_hand', fortune: 0.1, points: 0 },
    { key: 'long_shot', fortune: 0, points: 12.5 },
    { key: 'hot_hand', fortune: 0.2, points: 0 }
  ]

  test('carries the running total after each firing', () => {
    expect(payoutOf(40, FIRINGS)).toEqual({
      points: 40,
      steps: [
        { firing: FIRINGS[0], total: { points: 40, fortune: 0.1 } },
        { firing: FIRINGS[1], total: { points: 52.5, fortune: 0.1 } },
        { firing: FIRINGS[2], total: { points: 52.5, fortune: 0.3 } }
      ],
      total: { points: 52.5, fortune: 0.3 }
    })
  })

  test('totals its own points when nothing fires', () => {
    expect(payoutOf(40, [])).toEqual({ points: 40, steps: [], total: { points: 40, fortune: 0 } })
  })
})

describe('scoreCard', () => {
  test('sums the firings among themselves before they join the score', () => {
    const score = { points: 33.3, fortune: 1 }
    const payout = payoutOf(62.3, [
      { key: 'long_shot', fortune: 0, points: 12.6 },
      { key: 'consolation', fortune: 0, points: 6.3 }
    ])
    const banked = score.points + payout.points + (12.6 + 6.3)

    expect(scoreCard(score, payout).points).toBe(banked)
    expect(banked).not.toBe(score.points + payout.points + 12.6 + 6.3)
    expect(banked).not.toBe(score.points + payout.total.points)
  })
})

describe('answerRound with moons', () => {
  test('two eclipses triple a passed hard card', () => {
    expect(scoredPoints(moonRound(HARD_CARD, ['eclipse', 'eclipse']))).toBe(300)
  })

  test('Long Shot pays its share of the raised points', () => {
    expect(scoredPoints(moonRound(HARD_CARD, ['eclipse'], ['long_shot']))).toBe(300)
  })

  test('Consolation pays its share of the raised points on a fail', () => {
    expect(scoredPoints(moonRound(HARD_CARD, ['eclipse'], ['consolation']), false)).toBe(40)
  })

  test('a fail alone pays nothing', () => {
    expect(scoredPoints(moonRound(HARD_CARD, ['eclipse']), false)).toBe(0)
  })
})

describe('previewRound', () => {
  test('previews the raised points a pass then banks', () => {
    const round = moonRound(HARD_CARD, ['eclipse', 'crescent'], ['long_shot'])
    const { payout } = answerRound(round, { card_id: 1, passed: true })

    expect(payout.points).toBe(220)
    expect(previewRound(round, 1)).toEqual({ card_id: 1, ...payout })
  })

  test('previews the payout a pass on the card would bring', () => {
    const round = luckyRound()
    const { payout } = answerRound(round, { card_id: 1, passed: true })

    expect(previewRound(round, 1)).toEqual({ card_id: 1, ...payout })
  })

  test('leaves the round untouched', () => {
    const round = luckyRound()
    const before = structuredClone(round)

    previewRound(round, 1)

    expect(round).toEqual(before)
  })

  test('previews nothing for a card that was never dealt', () => {
    expect(previewRound(luckyRound(), 9)).toBeNull()
  })
})

describe('playRound', () => {
  test('plays nothing on a round without power-ups', () => {
    const round = testRound({ dealt: dealtFor([1, 2, 3]) })

    expect(playRound(round, { kind: 'play', key: 'draw_again' }, CTX)).toEqual({
      round,
      spends: []
    })
  })

  test('returns the same round when the play leaves the power-ups unchanged', () => {
    const round = luckyRound()

    expect(playRound(round, { kind: 'dismiss' }, CTX).round).toBe(round)
  })

  test('carries the changed power-ups onto a new round', () => {
    const powerups = startPowerUps([], { draw_again: 1 })
    const round = testRound({ dealt: dealtFor([1, 2, 3]), powerups })
    const played = playRound(round, { kind: 'play', key: 'draw_again' }, CTX)

    expect(played.round).not.toBe(round)
    expect(played.round.powerups.pending).not.toBeNull()
    expect(played.round.dealt).toBe(round.dealt)
  })
})

describe('endRound', () => {
  test('saves how the round ended', () => {
    expect(endRound(testRound(), PLAYED_OUT).ending).toEqual(PLAYED_OUT)
  })
})

describe('finishRound', () => {
  test('spends the fired power-ups, banks the bonuses and settles the result', () => {
    const round = { ...luckyRound(), target: 1 }
    const { round: answered } = answerRound(round, { card_id: 1, passed: true })
    const { score, target } = answered
    const result = { target, score: score.points * score.fortune, cleared: true }

    expect(finishRound(answered, PLAYED_OUT)).toEqual({
      spends: finish(answered.powerups),
      bonuses: roundBonuses(answered, PLAYED_OUT),
      result
    })
    expect(finishRound(answered, PLAYED_OUT).spends).toEqual([
      { key: 'beginners_luck', at: { kind: 'finish' } }
    ])
  })

  test('clears a clean sweep that falls short of the target', () => {
    const target = passPoints(DEALT_CARD) * 3
    const round = testRound({ dealt: dealtFor([1, 2]), target })
    const answered = answeredRound(round, [
      { card_id: 1, passed: true },
      { card_id: 2, passed: true }
    ])

    expect(finishRound(answered, PLAYED_OUT).result.cleared).toBe(true)
  })

  test('misses a round stopped short of the target with every answer passed', () => {
    const target = passPoints(DEALT_CARD) * 3
    const round = testRound({ dealt: dealtFor([1, 2]), target })
    const answered = answeredRound(round, [{ card_id: 1, passed: true }])

    expect(finishRound(answered, STOPPED).result.cleared).toBe(false)
  })

  test('clears a round with no target, paying no clear or ladder step', () => {
    const round = testRound({ score: { points: 300, fortune: 1.5 }, target: 0 })
    const { result, bonuses } = finishRound(round, STOPPED)

    expect(result).toEqual({ target: 0, score: 450, cleared: true })
    expect(bonuses).toEqual([])
  })

  test('spends nothing on a round without power-ups', () => {
    expect(finishRound(testRound(), PLAYED_OUT).spends).toEqual([])
  })

  test('pays the clear, then the ladder step that points times fortune reaches', () => {
    const round = testRound({ score: { points: 300, fortune: 1.5 }, target: 400 })

    expect(finishRound(round, PLAYED_OUT).bonuses).toEqual([
      { key: 'study.round_cleared', clips: 10 },
      { key: 'study.score_ladder', clips: 2, reach: 1.1 }
    ])
  })
})

describe('clearTierOf', () => {
  test.each([
    [0, false, 0],
    [0, true, 1],
    [1, false, 1],
    [1, true, 2]
  ])('a tier %d round, boss %s, clears at tier %d', (tier, boss, clear_tier) => {
    expect(clearTierOf(testRound({ tier, boss }))).toBe(clear_tier)
  })
})

describe('roundBonuses', () => {
  test('a cleared boss round at tier 0 pays thirteen for the clear', () => {
    const round = testRound({ score: { points: 100, fortune: 1 }, target: 100, boss: true })

    expect(roundBonuses(round, PLAYED_OUT)).toEqual([{ key: 'study.round_cleared', clips: 13 }])
  })

  test('a cleared boss round at tier 1 pays sixteen for the clear', () => {
    const round = testRound({
      score: { points: 100, fortune: 1 },
      target: 100,
      tier: 1,
      boss: true
    })

    expect(roundBonuses(round, PLAYED_OUT)).toEqual([{ key: 'study.round_cleared', clips: 16 }])
  })

  test('a missed round pays only its below-target step', () => {
    const round = testRound({ score: { points: 75, fortune: 1 }, target: 100, tier: 3 })

    expect(roundBonuses(round, PLAYED_OUT)).toEqual([
      { key: 'study.score_ladder', clips: 6, reach: 0.75 }
    ])
  })

  test('pays the last card when the round ends on the pass that crossed the target', () => {
    const target = passPoints(DEALT_CARD) * 2
    const round = testRound({ dealt: dealtFor([1, 2]), target })
    const answered = answeredRound(round, [
      { card_id: 1, passed: true },
      { card_id: 2, passed: true }
    ])

    expect(roundBonuses(answered, PLAYED_OUT)).toEqual([
      { key: 'study.round_cleared', clips: 10 },
      { key: 'study.clean_sweep', clips: 10 },
      { key: 'study.last_card', clips: 5 }
    ])
  })

  test('skips the last card when the user stopped after the crossing pass', () => {
    const target = passPoints(DEALT_CARD)
    const round = testRound({ dealt: dealtFor([1, 2]), target })
    const answered = answeredRound(round, [{ card_id: 1, passed: true }])
    const keys = roundBonuses(answered, STOPPED).map((bonus) => bonus.key)

    expect(keys).not.toContain('study.last_card')
  })

  test('skips the last card when another card follows the crossing pass', () => {
    const target = passPoints(DEALT_CARD)
    const round = testRound({ dealt: dealtFor([1, 2]), target })
    const answered = answeredRound(round, [
      { card_id: 1, passed: true },
      { card_id: 2, passed: false }
    ])
    const keys = roundBonuses(answered, PLAYED_OUT).map((bonus) => bonus.key)

    expect(keys).not.toContain('study.last_card')
  })

  test.each([
    [2, 2],
    [3, 4],
    [4, 6],
    [5, 6]
  ])('a card with %d slotted power-ups fired pays %d for synergy', (count, clips) => {
    const round = firedRound(firingsOn(1, count))

    expect(synergyOf(round)).toEqual({ key: 'study.synergy', clips, count })
  })

  test('pays synergy for the best card alone', () => {
    const round = firedRound([...firingsOn(1, 2), ...firingsOn(2, 3)])

    expect(synergyOf(round)).toEqual({ key: 'study.synergy', clips: 4, count: 3 })
  })

  test('counts a power-up that fires twice on a card once', () => {
    const firing = { card_id: 1, key: 'grit' }
    const round = firedRound([firing, firing, { card_id: 1, key: 'redemption' }])

    expect(synergyOf(round)).toEqual({ key: 'study.synergy', clips: 2, count: 2 })
  })

  test('never counts a hand play toward synergy', () => {
    const played = [{ key: 'draw_again', card_id: 1, picked: 0 }]
    const round = firedRound(firingsOn(1, 1), played)

    expect(synergyOf(round)).toBeUndefined()
  })

  test('pays synergy on a round that missed its target', () => {
    const round = firedRound(firingsOn(1, 2))

    expect(roundBonuses(round, STOPPED)).toEqual([{ key: 'study.synergy', clips: 2, count: 2 }])
  })
})

describe('historyOf', () => {
  test('lists each answer with its dealt facts in the order given', () => {
    const dealt = { 1: DEALT_CARD, 2: LEARNING_CARD }
    const answers = [
      { card_id: 2, passed: true },
      { card_id: 1, passed: false }
    ]

    expect(historyOf(testRound({ dealt, answers }))).toEqual([
      { ...LEARNING_CARD, card_id: 2, passed: true },
      { ...DEALT_CARD, card_id: 1, passed: false }
    ])
  })

  test('skips an answer whose card is no longer dealt', () => {
    const answers = [
      { card_id: 1, passed: true },
      { card_id: 9, passed: true }
    ]

    expect(historyOf(testRound({ dealt: dealtFor([1]), answers }))).toEqual([
      { ...DEALT_CARD, card_id: 1, passed: true }
    ])
  })
})
