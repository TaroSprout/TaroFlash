import type { ShallowRef } from 'vue'
import type { RewardKey } from '@shared/rewards'
import type { RewardBucket } from '@/api/rewards'
import { isHeld, withBucket, type HeldRewards } from './ledger'

type FetchBucket = (bucket: RewardKey) => Promise<RewardBucket>

function allLoaded(results: boolean[]): boolean {
  return results.every(Boolean)
}

export function useBucketLoader(held: ShallowRef<HeldRewards>, fetchBucket: FetchBucket) {
  let loads = new Map<RewardKey, Promise<boolean>>()

  function ensure(buckets: readonly RewardKey[]): Promise<boolean> {
    const loading = buckets.map(load)

    return Promise.all(loading).then(allLoaded)
  }

  function load(bucket: RewardKey): Promise<boolean> {
    if (isHeld(held.value, bucket)) return Promise.resolve(true)

    const started = loads
    const existing = started.get(bucket)

    if (existing) return existing

    const loading = fetchBucket(bucket).then(
      (rows) => adopt(started, bucket, rows),
      () => forget(started, bucket)
    )
    started.set(bucket, loading)

    return loading
  }

  function adopt(started: Map<RewardKey, Promise<boolean>>, bucket: RewardKey, rows: RewardBucket) {
    if (started !== loads) return false

    held.value = withBucket(held.value, bucket, rows)

    return true
  }

  function forget(started: Map<RewardKey, Promise<boolean>>, bucket: RewardKey): boolean {
    started.delete(bucket)

    return false
  }

  function reset(): void {
    loads = new Map()
  }

  return { ensure, reset }
}
