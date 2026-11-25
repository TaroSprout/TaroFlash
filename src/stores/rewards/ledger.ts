import { addPaperclips } from '@shared/currency'
import {
  applyBatch,
  type BucketRows,
  type ConfirmResponse,
  type Payout,
  type RewardEvent,
  type RewardKey,
  type RewardState
} from '@shared/rewards'

export type SnapshotGrant = Payout & { confirmed: boolean }

type Reported = {
  events: readonly RewardEvent[]
  payouts: readonly Payout[]
}

export type RewardSnapshot = {
  fetched: ReadonlyMap<RewardKey, BucketRows>
  reported: Reported
  unconfirmed: readonly string[]
  predicted: readonly Payout[]
}

export type BucketView = {
  events: RewardEvent[]
  grants: SnapshotGrant[]
}

export const EMPTY_SNAPSHOT: RewardSnapshot = {
  fetched: new Map(),
  reported: { events: [], payouts: [] },
  unconfirmed: [],
  predicted: []
}

const NO_EVENTS = { events: [], skipped: [] }

function confirmedGrant(payout: Payout): SnapshotGrant {
  return { ...payout, confirmed: true }
}

function predictedGrant(payout: Payout): SnapshotGrant {
  return { ...payout, confirmed: false }
}

function joined(rows: readonly BucketRows[]): BucketRows {
  return {
    events: rows.flatMap(({ events }) => events),
    payouts: rows.flatMap(({ payouts }) => payouts)
  }
}

function confirmedRows({ fetched, reported }: RewardSnapshot): BucketRows {
  const buckets = fetched.values()

  return joined([...buckets, reported])
}

function predictionRows(snapshot: RewardSnapshot): BucketRows {
  const confirmed = confirmedRows(snapshot)
  const predicted = { events: [], payouts: snapshot.predicted }

  return joined([confirmed, predicted])
}

export function isLoaded(snapshot: RewardSnapshot, bucket: RewardKey): boolean {
  return snapshot.fetched.has(bucket)
}

export function withBucket(
  snapshot: RewardSnapshot,
  bucket: RewardKey,
  rows: BucketRows
): RewardSnapshot {
  const fetched = new Map(snapshot.fetched).set(bucket, rows)

  return { ...snapshot, fetched }
}

export function predict(
  snapshot: RewardSnapshot,
  event: RewardEvent,
  buckets_loaded: boolean
): Payout[] | undefined {
  const rows = predictionRows(snapshot)
  const result = applyBatch(rows, { events: [event], skipped: [] })

  if (result.duplicates.length > 0) return undefined

  return buckets_loaded ? result.newPayouts : []
}

export function withReported(
  snapshot: RewardSnapshot,
  event: RewardEvent,
  predicted: readonly Payout[]
): RewardSnapshot {
  const { reported } = snapshot

  return {
    ...snapshot,
    reported: { ...reported, events: [...reported.events, event] },
    unconfirmed: [...snapshot.unconfirmed, event.id],
    predicted: [...snapshot.predicted, ...predicted]
  }
}

export function unsentEvents(snapshot: RewardSnapshot): RewardEvent[] {
  const unconfirmed = new Set(snapshot.unconfirmed)

  return snapshot.reported.events.filter(({ id }) => unconfirmed.has(id))
}

function withoutPending(snapshot: RewardSnapshot, event_id: string): RewardSnapshot {
  return {
    ...snapshot,
    unconfirmed: snapshot.unconfirmed.filter((id) => id !== event_id),
    predicted: snapshot.predicted.filter((payout) => payout.event_id !== event_id)
  }
}

function withoutReported({ events, payouts }: Reported, event_id: string): Reported {
  return { events: events.filter(({ id }) => id !== event_id), payouts }
}

function withOutcome(
  snapshot: RewardSnapshot,
  event_id: string,
  response: ConfirmResponse
): RewardSnapshot {
  const outcome = response.events[event_id]

  if (!outcome || !snapshot.unconfirmed.includes(event_id)) return snapshot

  const rest = withoutPending(snapshot, event_id)
  const { reported } = rest

  if (outcome.outcome === 'skipped')
    return { ...rest, reported: withoutReported(reported, event_id) }

  return { ...rest, reported: { ...reported, payouts: [...reported.payouts, ...outcome.payouts] } }
}

export function withConfirmed(
  snapshot: RewardSnapshot,
  sent: readonly RewardEvent[],
  response: ConfirmResponse
): RewardSnapshot {
  return sent.reduce((next, { id }) => withOutcome(next, id, response), snapshot)
}

export function shownState(confirmed: RewardState, snapshot: RewardSnapshot): RewardState {
  return snapshot.predicted.reduce((state, { amount }) => addPaperclips(state, amount), confirmed)
}

export function bucketView(snapshot: RewardSnapshot, bucket: RewardKey): BucketView | undefined {
  if (!isLoaded(snapshot, bucket)) return undefined

  const rows = confirmedRows(snapshot)
  const { history } = applyBatch(rows, NO_EVENTS)
  const events = [...(history.eventsByBucket[bucket] ?? [])]
  const ids = events.map(({ id }) => id)
  const event_ids = new Set(ids)
  const inBucket = ({ event_id }: Payout) => event_ids.has(event_id)
  const confirmed = history.payouts.filter(inBucket).map(confirmedGrant)
  const predicted = snapshot.predicted.filter(inBucket).map(predictedGrant)

  return { events, grants: [...confirmed, ...predicted] }
}
