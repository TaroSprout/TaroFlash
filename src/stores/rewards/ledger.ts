import { addPaperclips } from '@shared/currency'
import {
  applyBatch,
  readBucket,
  type BucketRows,
  type ConfirmResponse,
  type EventOutcome,
  type Payout,
  type RewardEvent,
  type RewardKey,
  type RewardState
} from '@shared/rewards'

export type SnapshotPayout = Payout & { confirmed: boolean }

type PredictedRows = {
  events: readonly RewardEvent[]
  payouts: readonly Payout[]
}

export type RewardSnapshot = {
  state: RewardState | undefined
  loaded: ReadonlySet<RewardKey>
  confirmed: BucketRows
  predicted: PredictedRows
}

export type BucketView = {
  events: RewardEvent[]
  payouts: SnapshotPayout[]
}

const NO_ROWS = { events: [], payouts: [] }

export const EMPTY_SNAPSHOT: RewardSnapshot = {
  state: undefined,
  loaded: new Set(),
  confirmed: NO_ROWS,
  predicted: NO_ROWS
}

function confirmedPayout(payout: Payout): SnapshotPayout {
  return { ...payout, confirmed: true }
}

function predictedPayout(payout: Payout): SnapshotPayout {
  return { ...payout, confirmed: false }
}

function joined(first: BucketRows, second: BucketRows): BucketRows {
  return {
    events: [...first.events, ...second.events],
    payouts: [...first.payouts, ...second.payouts]
  }
}

export function isLoaded(snapshot: RewardSnapshot, bucket: RewardKey): boolean {
  return snapshot.loaded.has(bucket)
}

function allLoaded(snapshot: RewardSnapshot, buckets: readonly RewardKey[]): boolean {
  return buckets.every((bucket) => isLoaded(snapshot, bucket))
}

export function withBucket(
  snapshot: RewardSnapshot,
  bucket: RewardKey,
  rows: BucketRows
): RewardSnapshot {
  const loaded = new Set(snapshot.loaded).add(bucket)
  const confirmed = joined(snapshot.confirmed, rows)

  return { ...snapshot, loaded, confirmed }
}

export function predict(snapshot: RewardSnapshot, event: RewardEvent): Payout[] | undefined {
  const rows = joined(snapshot.confirmed, snapshot.predicted)
  const result = applyBatch(rows, { events: [event], skipped: [] })

  if (result.duplicates.length > 0) return undefined

  const buckets = result.bucketsByEvent[event.id] ?? []

  return allLoaded(snapshot, buckets) ? result.newPayouts : []
}

export function withReported(
  snapshot: RewardSnapshot,
  event: RewardEvent,
  payouts: readonly Payout[]
): RewardSnapshot {
  const { predicted } = snapshot
  const events = [...predicted.events, event]

  return { ...snapshot, predicted: { events, payouts: [...predicted.payouts, ...payouts] } }
}

export function unsentEvents(snapshot: RewardSnapshot): RewardEvent[] {
  return [...snapshot.predicted.events]
}

function withoutEvent({ events, payouts }: PredictedRows, event_id: string): PredictedRows {
  return {
    events: events.filter(({ id }) => id !== event_id),
    payouts: payouts.filter((payout) => payout.event_id !== event_id)
  }
}

function withAccepted(confirmed: BucketRows, event: RewardEvent, outcome: EventOutcome) {
  if (outcome.outcome === 'skipped') return confirmed

  return joined(confirmed, { events: [event], payouts: outcome.payouts })
}

function withOutcome(
  snapshot: RewardSnapshot,
  event_id: string,
  response: ConfirmResponse
): RewardSnapshot {
  const outcome = response.events[event_id]
  const event = snapshot.predicted.events.find(({ id }) => id === event_id)

  if (!outcome || !event) return snapshot

  const predicted = withoutEvent(snapshot.predicted, event_id)
  const confirmed = withAccepted(snapshot.confirmed, event, outcome)

  return { ...snapshot, confirmed, predicted }
}

export function withConfirmed(
  snapshot: RewardSnapshot,
  sent: readonly RewardEvent[],
  response: ConfirmResponse
): RewardSnapshot {
  const settled = sent.reduce((next, { id }) => withOutcome(next, id, response), snapshot)

  return { ...settled, state: response.state }
}

export function shownState(
  snapshot: RewardSnapshot,
  loaded: RewardState | undefined
): RewardState | undefined {
  const state = snapshot.state ?? loaded

  if (!state) return undefined

  const { payouts } = snapshot.predicted

  return payouts.reduce((shown, { amount }) => addPaperclips(shown, amount), state)
}

export function bucketView(snapshot: RewardSnapshot, bucket: RewardKey): BucketView | undefined {
  if (!isLoaded(snapshot, bucket)) return undefined

  const confirmed = readBucket(snapshot.confirmed, bucket)
  const predicted = readBucket(snapshot.predicted, bucket)
  const payouts = [
    ...confirmed.payouts.map(confirmedPayout),
    ...predicted.payouts.map(predictedPayout)
  ]

  return { events: [...confirmed.events, ...predicted.events], payouts }
}
