import { describe, test, expect } from 'vite-plus/test'
import { FSRS_MAX_INTERVAL } from '@/utils/review-pacing/defaults'

describe('review-pacing constants', () => {
  test('FSRS_MAX_INTERVAL matches ts-fsrs default maximum_interval (~100 years)', () => {
    expect(FSRS_MAX_INTERVAL).toBe(36500)
  })
})
