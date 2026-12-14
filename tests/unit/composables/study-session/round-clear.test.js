import { describe, test, expect } from 'vite-plus/test'
import { isCleanSweep, isRoundCleared } from '@/composables/study-session/round-clear'
import { testRound } from '@tests/fixtures/study-session'

const PLAYED_OUT = { played_out: true }

const STOPPED = { played_out: false }

const SHORT = { points: 1, fortune: 1 }

const PASSED = [
  { card_id: 1, passed: true },
  { card_id: 2, passed: true }
]

const MISSED = [
  { card_id: 1, passed: true },
  { card_id: 2, passed: false }
]

describe('isCleanSweep', () => {
  test('a played-out round with every answer passed is a clean sweep', () => {
    expect(isCleanSweep(testRound({ answers: PASSED }), PLAYED_OUT)).toBe(true)
  })

  test('one failed answer breaks the sweep', () => {
    expect(isCleanSweep(testRound({ answers: MISSED }), PLAYED_OUT)).toBe(false)
  })

  test('a round stopped early is never a sweep', () => {
    expect(isCleanSweep(testRound({ answers: PASSED }), STOPPED)).toBe(false)
  })

  test('a round with no answers is never a sweep', () => {
    expect(isCleanSweep(testRound(), PLAYED_OUT)).toBe(false)
  })
})

describe('isRoundCleared', () => {
  test('a round that reaches its target clears', () => {
    const round = testRound({ score: SHORT, target: 1, answers: MISSED })

    expect(isRoundCleared(round, STOPPED)).toBe(true)
  })

  test('a clean sweep short of its target clears', () => {
    const round = testRound({ score: SHORT, target: 100, answers: PASSED })

    expect(isRoundCleared(round, PLAYED_OUT)).toBe(true)
  })

  test('a round short of its target with a miss does not clear', () => {
    const round = testRound({ score: SHORT, target: 100, answers: MISSED })

    expect(isRoundCleared(round, PLAYED_OUT)).toBe(false)
  })
})
