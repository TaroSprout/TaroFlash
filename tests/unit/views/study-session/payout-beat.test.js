import { describe, test, expect } from 'vite-plus/test'
import {
  PAYOUT_START,
  isPayoutInput,
  payoutAfter,
  payoutOn
} from '@/views/study-session/machine/payout-beat'
import { liveSession } from '@tests/fixtures/study-session'
import { UNOPENED } from '@/composables/study-session/session-boot'

const PAYOUT = { phase: 'summary' }
const STUDYING = { phase: 'study', stage: 'studying', overlay: null }

const DEALT = { type: 'payout-dealt' }

const BEATS = ['deal', 'rest']

describe('isPayoutInput', () => {
  test('accepts payout-dealt', () => {
    expect(isPayoutInput(DEALT)).toBe(true)
  })

  test.each(['flip-in-done', 'payout-filled', 'payout-settled'])('rejects %s', (type) => {
    expect(isPayoutInput({ type })).toBe(false)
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
  test('starts on the deal', () => {
    expect(PAYOUT_START).toBe('deal')
  })

  test('on the payout, deal + payout-dealt moves to rest', () => {
    expect(payoutAfter('deal', PAYOUT)).toBe('rest')
  })

  test('a payout-dealt at rest leaves the beat alone', () => {
    expect(payoutAfter('rest', PAYOUT)).toBe('rest')
  })

  test('is ignored off the payout', () => {
    expect(payoutAfter('deal', STUDYING)).toBe('deal')
  })
})
