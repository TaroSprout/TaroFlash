import type { ShallowRef } from 'vue'
import type { BucketRows, RewardKey } from '@shared/rewards'
import { isLoaded, withBucket, type RewardSnapshot } from './ledger'

type FetchBucket = (bucket: RewardKey) => Promise<BucketRows>

type BucketLoaderOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  fetchBucket: FetchBucket
  session: () => AbortSignal
}

function allLoaded(results: boolean[]): boolean {
  return results.every(Boolean)
}

export function useBucketLoader({ snapshot, fetchBucket, session }: BucketLoaderOptions) {
  const loads = new Map<RewardKey, Promise<boolean>>()

  function ensure(buckets: readonly RewardKey[]): Promise<boolean> {
    const loading = buckets.map(load)

    return Promise.all(loading).then(allLoaded)
  }

  function load(bucket: RewardKey): Promise<boolean> {
    if (isLoaded(snapshot.value, bucket)) return Promise.resolve(true)

    const existing = loads.get(bucket)

    if (existing) return existing

    const signal = session()
    const loading = fetchBucket(bucket).then(
      (rows) => adopt(signal, bucket, rows),
      () => forget(signal, bucket)
    )
    loads.set(bucket, loading)

    return loading
  }

  function adopt(signal: AbortSignal, bucket: RewardKey, rows: BucketRows): boolean {
    if (signal.aborted) return false

    snapshot.value = withBucket(snapshot.value, bucket, rows)

    return true
  }

  function forget(signal: AbortSignal, bucket: RewardKey): boolean {
    if (!signal.aborted) loads.delete(bucket)

    return false
  }

  function reset(): void {
    loads.clear()
  }

  return { ensure, reset }
}
