import { describe, test, expect, vi } from 'vite-plus/test'

vi.mock('@/api/rewards/db', () => ({
  fetchRewardState: vi.fn(),
  fetchRewardBucket: vi.fn(),
  confirmRewardEvents: vi.fn(),
  fetchSessionEarnings: vi.fn()
}))

import * as rewardsApi from '@/api/rewards'
import { fetchRewardBucket } from '@/api/rewards/db'

describe('@/api/rewards barrel', () => {
  test('exports useRewardBucketFetch', () => {
    expect(rewardsApi.useRewardBucketFetch).toBeTypeOf('function')
  })

  test('does not export fetchRewardBucket', () => {
    expect(rewardsApi).not.toHaveProperty('fetchRewardBucket')
  })

  test('useRewardBucketFetch returns the bucket fetcher', () => {
    expect(rewardsApi.useRewardBucketFetch()).toBe(fetchRewardBucket)
  })
})
