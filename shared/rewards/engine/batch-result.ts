import type { EventWithBuckets, RewardEvent } from '@shared/rewards/events/index.ts'
import type { RewardKey } from '@shared/rewards/keys/index.ts'
import type { Payout } from '@shared/rewards/payouts/index.ts'
import { hasEvent, type PaidPayouts, type RewardHistory } from './history.ts'

export type BatchResult = {
  history: RewardHistory
  newPayouts: Payout[]
  newEvents: RewardEvent[]
  bucketsByEvent: Record<string, RewardKey[]>
  duplicates: string[]
  skipped: string[]
}

export function isDuplicate({ history, newEvents }: BatchResult, event: RewardEvent): boolean {
  return hasEvent(history, event.id) || newEvents.some(({ id }) => id === event.id)
}

export function addDuplicate(result: BatchResult, event: RewardEvent): BatchResult {
  return { ...result, duplicates: [...result.duplicates, event.id] }
}

export function addNewEvent(
  result: BatchResult,
  { event, buckets, history, newPayouts }: EventWithBuckets & PaidPayouts
): BatchResult {
  return {
    ...result,
    history,
    newPayouts: [...result.newPayouts, ...newPayouts],
    newEvents: [...result.newEvents, event],
    bucketsByEvent: { ...result.bucketsByEvent, [event.id]: [...buckets] }
  }
}
