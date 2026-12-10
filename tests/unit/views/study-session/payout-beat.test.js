import { describe, test, expect } from 'vite-plus/test'
import {
  PAYOUT_START,
  isPayoutInput,
  payoutAfter,
  payoutAt,
  payoutOn
} from '@/views/study-session/payout-beat'
import { liveSession } from '@tests/fixtures/study-session'
import { UNOPENED } from '@/views/study-session/session-boot'

const PAYOUT = { phase: 'summary', view: { kind: 'payout' } }
const STATS = { phase: 'summary', view: { kind: 'stats' } }
const CATEGORY = {
  phase: 'summary',
  view: { kind: 'category', category: 'correct', mode: { kind: 'browsing' } }
}
const STUDYING = { phase: 'study', stage: 'studying', overlay: null }

const FILLED = { type: 'payout-filled', award_count: 2 }
const FILLED_EMPTY = { type: 'payout-filled', award_count: 0 }
const DEALT = { type: 'payout-dealt' }
const SETTLED = { type: 'payout-settled' }

const BEATS = ['score', 'deal', 'settle', 'rest']
const INPUTS = [FILLED, DEALT, SETTLED]

describe('isPayoutInput', () => {
  test.each(INPUTS)('accepts $type', (input) => {
    expect(isPayoutInput(input)).toBe(true)
  })

  test('rejects any other input', () => {
    expect(isPayoutInput({ type: 'flip-in-done' })).toBe(false)
  })
})

describe('payoutOn', () => {
  test.each(BEATS)('resets %s to the start outside the summary', (beat) => {
    const session = liveSession({ phase: 'studying' })

    expect(payoutOn(beat, { session })).toBe(PAYOUT_START)
    expect(payoutOn(beat, { session: UNOPENED })).toBe(PAYOUT_START)
  })

  test.each(BEATS)('holds %s inside the summary', (beat) => {
    const session = liveSession({ phase: 'summary' })

    expect(payoutOn(beat, { session })).toBe(beat)
  })
})

describe('payoutAfter', () => {
  test.each([
    ['score', FILLED, 'deal'],
    ['score', FILLED_EMPTY, 'settle'],
    ['deal', DEALT, 'rest'],
    ['settle', SETTLED, 'rest']
  ])('on the payout, %s + %o moves to %s', (beat, input, next) => {
    expect(payoutAfter(beat, PAYOUT, input)).toBe(next)
  })

  const ADVANCING = new Set(['score:payout-filled', 'deal:payout-dealt', 'settle:payout-settled'])
  const STRAY = BEATS.flatMap((beat) =>
    INPUTS.filter((input) => !ADVANCING.has(`${beat}:${input.type}`)).map((input) => [
      beat,
      input.type,
      input
    ])
  )

  test.each(STRAY)('an out-of-order %s + %s leaves the beat alone', (beat, _type, input) => {
    expect(payoutAfter(beat, PAYOUT, input)).toBe(beat)
  })

  test.each([STATS, CATEGORY, STUDYING])('is ignored off the payout view', (position) => {
    expect(payoutAfter('score', position, FILLED)).toBe('score')
    expect(payoutAfter('deal', position, DEALT)).toBe('deal')
    expect(payoutAfter('settle', position, SETTLED)).toBe('settle')
  })
})

describe('payoutAt', () => {
  test.each(BEATS)('lands %s at rest on stats and on a category', (beat) => {
    expect(payoutAt(beat, STATS)).toBe('rest')
    expect(payoutAt(beat, CATEGORY)).toBe('rest')
  })

  test.each(BEATS)('leaves %s alone on the payout and while studying', (beat) => {
    expect(payoutAt(beat, PAYOUT)).toBe(beat)
    expect(payoutAt(beat, STUDYING)).toBe(beat)
  })
})
