import type { ShallowRef } from 'vue'
import {
  readBucket,
  type BucketRows,
  type ConfirmResponse,
  type LandedPayout,
  type RewardEvent,
  type RewardKey
} from '@shared/rewards'
import {
  confirmedUnshown,
  withBucket,
  withConfirmed,
  type RewardSnapshot,
  type UnshownConfirmation
} from './ledger'

export type Announce = (event: RewardEvent, payouts: readonly LandedPayout[]) => void

function adoptedOutcome(
  snapshot: RewardSnapshot,
  next: RewardSnapshot,
  adopted: readonly LandedPayout[],
  event_id: string
): UnshownConfirmation[] {
  const event = snapshot.predicted.events.find(({ id }) => id === event_id)

  if (!event || next.unshown.has(event_id)) return []

  const payouts = adopted.filter((payout) => payout.event_id === event_id)

  return [{ event, payouts }]
}

function adoptedUnshown(
  snapshot: RewardSnapshot,
  next: RewardSnapshot,
  bucket: RewardKey,
  rows: BucketRows
): UnshownConfirmation[] {
  if (snapshot.unshown.size === 0) return []

  const unshown_ids = [...snapshot.unshown]
  const { payouts } = readBucket(rows, bucket)

  return unshown_ids.flatMap((event_id) => adoptedOutcome(snapshot, next, payouts, event_id))
}

function announceAll(unshown: readonly UnshownConfirmation[], announce: Announce): void {
  for (const { event, payouts } of unshown) announce(event, payouts)
}

export function adoptBucket(
  snapshot: ShallowRef<RewardSnapshot>,
  bucket: RewardKey,
  rows: BucketRows,
  announce: Announce
): void {
  const current = snapshot.value
  const next = withBucket(current, bucket, rows)
  const unshown = adoptedUnshown(current, next, bucket, rows)

  snapshot.value = next
  announceAll(unshown, announce)
}

export function confirmSend(
  snapshot: ShallowRef<RewardSnapshot>,
  sent: readonly RewardEvent[],
  response: ConfirmResponse,
  announce: Announce
): void {
  const current = snapshot.value
  const next = withConfirmed(current, sent, response)
  const unshown = confirmedUnshown(current, sent, response)

  snapshot.value = next
  announceAll(unshown, announce)
}
