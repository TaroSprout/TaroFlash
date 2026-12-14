import { describe, test, expect } from 'vite-plus/test'
import { outcomeOf, settledOutcome } from '@/composables/study-session/session-outcome'
import { drop, stop } from '@/composables/study-session/session-record'
import { startPowerUps } from '@shared/powerups'
import { passPoints } from '@shared/rewards'
import { answerRound } from '@/composables/study-session/round'
import { standingOf } from '@/composables/study-session/round-read'
import { roundLoot } from '@/composables/study-session/round-loot'
import { roundMoonPack } from '@/composables/study-session/round-moon-pack'
import { DEALT_CARD, dealtFor, testRound, withRound } from '@tests/fixtures/study-session'

const SESSION = { session_id: 's1', deck_ids: [1], sides: {}, closed: false }

const PLAYED_OUT = { played_out: true }

const STOPPED = { played_out: false }

const CLEARED = { key: 'study.round_cleared', clips: 10 }

const LAST_CARD = { key: 'study.last_card', clips: 5 }

const CLEAN_SWEEP = { key: 'study.clean_sweep', clips: 10 }

const TARGET = passPoints(DEALT_CARD)

function entry(card_id) {
  return { card_id, result: { card_id, passed: true }, review: { difficulty: 1 }, save: 'saved' }
}

function studied(queue, answered, { target = TARGET, ending = null } = {}) {
  const unscored = testRound({ dealt: dealtFor(queue), target })
  const round = answered.reduce(
    (running, card_id) => answerRound(running, { card_id, passed: true }).round,
    unscored
  )

  return {
    ...SESSION,
    phase: 'studying',
    queue,
    entries: answered.map(entry),
    round: { ...round, ending }
  }
}

describe('outcomeOf', () => {
  test('is null before the round ends, even with every card answered', () => {
    expect(outcomeOf(studied([1, 2], [1]))).toBeNull()
    expect(outcomeOf(studied([1], [1]))).toBeNull()
  })

  test('a played-out round pays its clear, clean sweep and last card', () => {
    const record = studied([1], [1], { ending: PLAYED_OUT })
    const { points, fortune } = record.round.score

    expect(outcomeOf(record)).toEqual({
      result: { target: TARGET, score: points * fortune, cleared: true },
      bonuses: [CLEARED, CLEAN_SWEEP, LAST_CARD],
      spends: [],
      loot: roundLoot('s1', record.round, PLAYED_OUT),
      moon_pack: []
    })
  })

  test('a cleared boss round offers its moon pack', () => {
    const record = withRound(studied([1], [1]), { boss: true, ending: PLAYED_OUT })
    const { moon_pack } = outcomeOf(record)

    expect(moon_pack).toHaveLength(3)
    expect(moon_pack).toEqual(roundMoonPack('s1', record.round, PLAYED_OUT))
  })

  test('a stopped round pays no clean sweep or last card', () => {
    const outcome = outcomeOf(studied([1, 2], [1], { ending: STOPPED }))

    expect(outcome.bonuses).toEqual([CLEARED])
    expect(outcome.loot).toHaveLength(1)
  })

  test('a round stopped short of its target is uncleared and drops no loot', () => {
    expect(outcomeOf(studied([1, 2], [], { ending: STOPPED }))).toEqual({
      result: { target: TARGET, score: 0, cleared: false },
      bonuses: [],
      spends: [],
      loot: [],
      moon_pack: []
    })
  })

  test('a clean sweep short of the target clears the round without reaching it', () => {
    const record = studied([1], [1], { target: TARGET * 10, ending: PLAYED_OUT })
    const outcome = outcomeOf(record)

    expect(outcome.result.cleared).toBe(true)
    expect(standingOf(record.round).reached).toBe(false)
    expect(outcome.bonuses).toEqual([CLEARED, CLEAN_SWEEP])
    expect(outcome.loot).toHaveLength(1)
  })

  test('lists the power-ups the round spent', () => {
    const firings = [{ card_id: 1, key: 'beginners_luck' }]
    const powerups = { ...startPowerUps(['beginners_luck'], {}), firings }
    const record = withRound(studied([1, 2], [1]), { powerups, ending: STOPPED })

    expect(outcomeOf(record).spends).toEqual([{ key: 'beginners_luck', at: { kind: 'finish' } }])
  })

  test('a card dropped after the round ended does not change it', () => {
    const { record } = stop(studied([1, 2], [1]))
    const dropped = drop(record, 2).record

    expect(dropped.queue).toEqual([1])
    expect(outcomeOf(dropped)).toEqual(outcomeOf(record))
  })
})

describe('settledOutcome', () => {
  test('settles a round under the ending it is given', () => {
    const record = studied([1], [1])
    const ended = withRound(record, { ending: PLAYED_OUT })

    expect(settledOutcome(record, PLAYED_OUT)).toEqual(outcomeOf(ended))
  })
})
