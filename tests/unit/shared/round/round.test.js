import { describe, test, expect } from 'vite-plus/test'
import { answer, finish, startPowerUps } from '@shared/powerups'
import { ladderClips, passPoints } from '@shared/rewards'
import {
  answerRound,
  backfillRound,
  dealRound,
  equipRound,
  finishRound,
  historyOf,
  NO_PAYOUT,
  playRound,
  previewRound,
  roundResult,
  roundTarget,
  startScore
} from '@shared/round'
import { DEALT_CARD, dealtFor, testRound } from '@tests/fixtures/study-session'

const NEW_CARD = { ...DEALT_CARD, is_new: true }

const CTX = { card_id: 1, pool: [2, 3] }

function luckyRound(dealt = { 1: NEW_CARD, 2: DEALT_CARD }) {
  return testRound({ dealt, powerups: startPowerUps(['beginners_luck'], {}) })
}

describe('dealRound', () => {
  test('starts a fresh round over the dealt cards, targeted at the tier', () => {
    const dealt = { 1: DEALT_CARD, 2: { ...DEALT_CARD, weight: 0.5 } }

    expect(dealRound(dealt, 2)).toEqual({
      score: startScore(),
      answers: [],
      powerups: null,
      dealt,
      target: roundTarget(Object.values(dealt), 2)
    })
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

    expect(payout).toEqual({ points, firings: [] })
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
    const scored = { ...NEW_CARD, card_id: 1, passed: true }
    const outcome = answer(round.powerups, scored, [])
    const { round: answered, payout } = answerRound(round, { card_id: 1, passed: true })

    expect(outcome.firings).not.toEqual([])
    expect(payout).toEqual({ points: passPoints(NEW_CARD), firings: outcome.firings })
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
})

describe('previewRound', () => {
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

describe('finishRound', () => {
  test('spends the fired power-ups, banks the clips and settles the result', () => {
    const round = { ...luckyRound(), target: 1 }
    const { round: answered } = answerRound(round, { card_id: 1, passed: true })
    const { score, target } = answered
    const result = roundResult({ target, ...score })

    expect(finishRound(answered)).toEqual({
      spends: finish(answered.powerups),
      clips: ladderClips(result),
      result
    })
    expect(finishRound(answered).spends).toEqual([
      { key: 'beginners_luck', at: { kind: 'finish' } }
    ])
  })

  test('spends nothing on a round without power-ups', () => {
    expect(finishRound(testRound()).spends).toEqual([])
  })

  test('pays the ladder step that points times fortune reaches against the target', () => {
    const round = testRound({ score: { points: 300, fortune: 1.5 }, target: 400 })

    expect(finishRound(round).clips).toBe(12)
  })
})

describe('historyOf', () => {
  test('lists each answer with its dealt facts in the order given', () => {
    const dealt = { 1: DEALT_CARD, 2: NEW_CARD }
    const answers = [
      { card_id: 2, passed: true },
      { card_id: 1, passed: false }
    ]

    expect(historyOf(testRound({ dealt, answers }))).toEqual([
      { ...NEW_CARD, card_id: 2, passed: true },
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
