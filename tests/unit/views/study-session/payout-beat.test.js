import { describe, test, expect } from 'vite-plus/test'
import { PAYOUT_START, payoutOn } from '@/views/study-session/machine/payout-beat'
import { liveSession } from '@tests/fixtures/study-session'
import { UNOPENED } from '@/composables/study-session/session-boot'

const PAYOUT = { phase: 'summary' }
const STUDYING = { phase: 'study', stage: 'studying', overlay: null }

const DEALT = { type: 'payout-dealt' }
const OTHER = { type: 'flip-in-done' }

const BEATS = ['deal', 'rest']

describe('payoutOn', () => {
  const SUMMARY = liveSession({ phase: 'summary' })

  test('starts on the deal', () => {
    expect(PAYOUT_START).toBe('deal')
  })

  test.each(BEATS)('resets %s to the start outside the summary', (beat) => {
    const session = liveSession({ phase: 'studying' })

    expect(payoutOn(beat, { session, event: OTHER }, STUDYING)).toBe(PAYOUT_START)
    expect(payoutOn(beat, { session: UNOPENED, event: OTHER }, STUDYING)).toBe(PAYOUT_START)
  })

  test.each(BEATS)('holds %s inside the summary', (beat) => {
    expect(payoutOn(beat, { session: SUMMARY, event: OTHER }, PAYOUT)).toBe(beat)
  })

  test('on the payout, deal + payout-dealt moves to rest', () => {
    expect(payoutOn('deal', { session: SUMMARY, event: DEALT }, PAYOUT)).toBe('rest')
  })

  test('a payout-dealt at rest leaves the beat alone', () => {
    expect(payoutOn('rest', { session: SUMMARY, event: DEALT }, PAYOUT)).toBe('rest')
  })

  test('a payout-dealt is ignored off the payout', () => {
    expect(payoutOn('deal', { session: SUMMARY, event: DEALT }, STUDYING)).toBe('deal')
  })
})
