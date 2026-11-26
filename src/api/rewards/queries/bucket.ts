import type { BucketRows, RewardKey } from '@shared/rewards'
import { fetchRewardBucket } from '../db'

export function useRewardBucketFetch(): (bucket: RewardKey) => Promise<BucketRows> {
  return fetchRewardBucket
}
