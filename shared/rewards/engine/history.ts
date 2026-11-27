import {
  eventsIn,
  type BucketedHistory,
  type EventsByBucket,
  type EventWithBuckets,
  type RewardEvent
} from '@shared/rewards/events/index.ts'
import type { RewardKey } from '@shared/rewards/keys/index.ts'
import { payoutKey, type LandedPayout, type Payout } from '@shared/rewards/payouts/index.ts'

export type RewardHistory = BucketedHistory & {
  payouts: readonly Payout[]
}

export type LandedHistory = BucketedHistory & {
  payouts: readonly LandedPayout[]
}

export type PaidPayouts = {
  history: RewardHistory
  newPayouts: Payout[]
}

export type BucketContents = {
  events: RewardEvent[]
  payouts: LandedPayout[]
}

export const EMPTY_HISTORY: RewardHistory = { eventsByBucket: {}, payouts: [] }

export function isPaid(history: RewardHistory, payout: Payout): boolean {
  const key = payoutKey(payout)

  return history.payouts.some((existing) => payoutKey(existing) === key)
}

export function hasEvent(history: RewardHistory, id: string): boolean {
  const buckets = Object.values(history.eventsByBucket)

  return buckets.some((events) => events?.some((event) => event.id === id))
}

export function addEventToHistory(
  history: RewardHistory,
  { event, buckets }: EventWithBuckets
): RewardHistory {
  const eventsByBucket: EventsByBucket = { ...history.eventsByBucket }

  for (const bucket of buckets) {
    eventsByBucket[bucket] = [...eventsIn(history, bucket), event]
  }

  return { ...history, eventsByBucket }
}

export function bucketContents(history: LandedHistory, bucket: RewardKey): BucketContents {
  const events = [...eventsIn(history, bucket)]
  const ids = events.map(({ id }) => id)
  const event_ids = new Set(ids)
  const payouts = history.payouts.filter(({ event_id }) => event_ids.has(event_id))

  return { events, payouts }
}

export function addUnpaidPayouts(history: RewardHistory, payouts: readonly Payout[]): PaidPayouts {
  const newPayouts = payouts.filter((payout) => !isPaid(history, payout))

  return { history: { ...history, payouts: [...history.payouts, ...newPayouts] }, newPayouts }
}
