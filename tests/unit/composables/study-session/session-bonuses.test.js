import { describe, test, expect } from 'vite-plus/test'
import {
  finishedRoundOf,
  recordBonuses,
  recordClips,
  recordLoot,
  roundEndingOf
} from '@/composables/study-session/session-bonuses'
import { passPoints } from '@shared/rewards'
import { answerRound } from '@/composables/study-session/round'
import { DEALT_CARD, dealtFor, testRound } from '@tests/fixtures/study-session'

const SESSION = { session_id: 's1', deck_ids: [1], sides: {}, closed: false }

const LAST_CARD = { key: 'study.last_card', clips: 5 }

const CLEAN_SWEEP = { key: 'study.clean_sweep', clips: 10 }

const TARGET = passPoints(DEALT_CARD)

function entry(card_id) {
  return { card_id, result: { card_id, passed: true }, review: { difficulty: 1 }, save: 'saved' }
}

function crossedOnLast(queue, answered) {
  const unscored = testRound({ dealt: dealtFor(queue), target: TARGET })
  const round = answered.reduce(
    (running, card_id) => answerRound(running, { card_id, passed: true }).round,
    unscored
  )

  return { ...SESSION, phase: 'studying', queue, entries: answered.map(entry), round }
}

describe('roundEndingOf', () => {
  test('a record with every card answered is played out', () => {
    expect(roundEndingOf(crossedOnLast([1], [1]))).toEqual({ played_out: true })
  })

  test('a record with a card left to serve is not played out', () => {
    expect(roundEndingOf(crossedOnLast([1, 2], [1]))).toEqual({ played_out: false })
  })
})

describe('recordBonuses', () => {
  test('pays the last card on a played-out record', () => {
    expect(recordBonuses(crossedOnLast([1], [1]))).toContainEqual(LAST_CARD)
  })

  test('pays no last card on a record stopped with a card left', () => {
    expect(recordBonuses(crossedOnLast([1, 2], [1]))).not.toContainEqual(LAST_CARD)
  })
})

describe('recordLoot', () => {
  test('drops loot for a played-out record', () => {
    expect(recordLoot(crossedOnLast([1], [1]))).toHaveLength(1)
  })
})

describe('recordClips', () => {
  test('sums the bonuses the record pays', () => {
    expect(recordClips(crossedOnLast([1], [1]))).toBe(10 + CLEAN_SWEEP.clips + LAST_CARD.clips)
  })
})

describe('finishedRoundOf', () => {
  test('a record that crossed its target finishes cleared, with its score', () => {
    const record = crossedOnLast([1], [1])

    expect(finishedRoundOf(record)).toEqual({
      target: TARGET,
      score: record.round.score.points * record.round.score.fortune,
      cleared: true
    })
  })

  test('a record short of its target finishes uncleared', () => {
    const record = crossedOnLast([1, 2], [])

    expect(finishedRoundOf(record)).toMatchObject({ score: 0, cleared: false })
  })
})
