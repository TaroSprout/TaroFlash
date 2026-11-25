import type { ShallowRef } from 'vue'
import type { BucketRows, RewardKey } from '@shared/rewards'
import { createLoadOnce } from '@/utils/load-once'
import { isLoaded, withBucket, type RewardSnapshot } from './ledger'

type FetchBucket = (bucket: RewardKey) => Promise<BucketRows>

type BucketLoaderOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  fetchBucket: FetchBucket
  session: () => AbortSignal
}

export function useBucketLoader({ snapshot, fetchBucket, session }: BucketLoaderOptions) {
  const loads = createLoadOnce(fetchAndAdopt)

  async function ensure(buckets: readonly RewardKey[]): Promise<void> {
    const missing = buckets.filter((bucket) => !isLoaded(snapshot.value, bucket))
    const loading = loads.loadEach(missing)

    await Promise.allSettled(loading)
  }

  function fetchAndAdopt(bucket: RewardKey): Promise<void> {
    const signal = session()
    const fetching = fetchBucket(bucket)

    return fetching.then((rows) => adopt(signal, bucket, rows))
  }

  function adopt(signal: AbortSignal, bucket: RewardKey, rows: BucketRows): void {
    if (signal.aborted) return

    snapshot.value = withBucket(snapshot.value, bucket, rows)
  }

  return { ensure, reset: loads.clear }
}
