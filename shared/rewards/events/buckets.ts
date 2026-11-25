import type { RewardKey } from '@shared/rewards/keys/index.ts'
import type { RewardEvent } from './registry.ts'

export type EventsByBucket = Partial<Record<RewardKey, readonly RewardEvent[]>>

export type EventWithBuckets = {
  event: RewardEvent
  buckets: readonly RewardKey[]
}

export type BucketedHistory = {
  eventsByBucket: EventsByBucket
}

export function eventsIn(history: BucketedHistory, bucket: RewardKey): readonly RewardEvent[] {
  return history.eventsByBucket[bucket] ?? []
}
