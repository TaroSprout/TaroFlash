import type { ShallowRef } from 'vue'
import {
  bucketOf,
  type BucketFields,
  type BucketRows,
  type EventType,
  type RewardKey
} from '@shared/rewards'
import { createLoadOnce } from '@/utils/load-once'
import { isLoaded, type RewardSnapshot } from './ledger'
import { adoptBucket, type Announce } from './settle'

type FetchBucket = (bucket: RewardKey) => Promise<BucketRows>

type BucketLoaderOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  fetchBucket: FetchBucket
  session: () => AbortSignal
  signedIn: () => boolean
  announce: Announce
}

export function useBucketLoader({
  snapshot,
  fetchBucket,
  session,
  signedIn,
  announce
}: BucketLoaderOptions) {
  const loads = createLoadOnce(fetchAndAdopt)

  async function ensure(buckets: readonly RewardKey[]): Promise<void> {
    const missing = buckets.filter((bucket) => !isLoaded(snapshot.value, bucket))
    const loading = loads.loadEach(missing)

    await Promise.allSettled(loading)
  }

  function preload<Type extends EventType>(type: Type, fields: BucketFields<Type>): Promise<void> {
    if (!signedIn()) return Promise.resolve()

    const bucket = bucketOf(type, fields)

    return ensure([bucket])
  }

  function fetchAndAdopt(bucket: RewardKey): Promise<void> {
    const signal = session()
    const fetching = fetchBucket(bucket)

    return fetching.then((rows) => adopt(signal, bucket, rows))
  }

  function adopt(signal: AbortSignal, bucket: RewardKey, rows: BucketRows): void {
    if (signal.aborted) return

    adoptBucket(snapshot, bucket, rows, announce)
  }

  return { ensure, preload, reset: loads.clear }
}
