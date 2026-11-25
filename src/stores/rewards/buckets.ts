import type { ShallowRef } from 'vue'
import type { BucketRows, RewardKey } from '@shared/rewards'
import { isLoaded, withBucket, type RewardSnapshot } from './ledger'

type FetchBucket = (bucket: RewardKey) => Promise<BucketRows>

type BucketLoaderOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  fetchBucket: FetchBucket
  session: () => AbortSignal
}

export function useBucketLoader({ snapshot, fetchBucket, session }: BucketLoaderOptions) {
  const loads = new Map<RewardKey, Promise<void>>()

  async function ensure(buckets: readonly RewardKey[]): Promise<void> {
    const loading = buckets.map(load)

    await Promise.all(loading)
  }

  function load(bucket: RewardKey): Promise<void> {
    if (isLoaded(snapshot.value, bucket)) return Promise.resolve()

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

  function adopt(signal: AbortSignal, bucket: RewardKey, rows: BucketRows): void {
    if (signal.aborted) return

    snapshot.value = withBucket(snapshot.value, bucket, rows)
  }

  function forget(signal: AbortSignal, bucket: RewardKey): void {
    if (!signal.aborted) loads.delete(bucket)
  }

  function reset(): void {
    loads.clear()
  }

  return { ensure, reset }
}
