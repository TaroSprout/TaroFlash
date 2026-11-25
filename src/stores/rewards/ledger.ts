import { addPaperclips } from '@shared/currency'
import { isPlainObject } from '@shared/guards.ts'
import {
  applyBatch,
  type BucketRows,
  type ConfirmResponse,
  type EventOutcome,
  type Payout,
  type RewardEvent,
  type RewardKey,
  type RewardState
} from '@shared/rewards'

export type SnapshotGrant = Payout & { confirmed: boolean }

type Accepted = {
  events: readonly RewardEvent[]
  payouts: readonly Payout[]
}

type Pending = {
  event: RewardEvent
  predicted: readonly Payout[]
}

export type RewardSnapshot = {
  state: RewardState | undefined
  fetched: ReadonlyMap<RewardKey, BucketRows>
  accepted: Accepted
  pending: readonly Pending[]
}

export type BucketView = {
  events: RewardEvent[]
  grants: SnapshotGrant[]
}

export const EMPTY_SNAPSHOT: RewardSnapshot = {
  state: undefined,
  fetched: new Map(),
  accepted: { events: [], payouts: [] },
  pending: []
}

const NO_EVENTS = { events: [], skipped: [] }

function confirmedGrant(payout: Payout): SnapshotGrant {
  return { ...payout, confirmed: true }
}

function predictedGrant(payout: Payout): SnapshotGrant {
  return { ...payout, confirmed: false }
}

function pendingEvents({ pending }: RewardSnapshot): RewardEvent[] {
  return pending.map(({ event }) => event)
}

function pendingPayouts({ pending }: RewardSnapshot): Payout[] {
  return pending.flatMap(({ predicted }) => predicted)
}

function joined(rows: readonly BucketRows[]): BucketRows {
  return {
    events: rows.flatMap(({ events }) => events),
    payouts: rows.flatMap(({ payouts }) => payouts)
  }
}

function historyRows(snapshot: RewardSnapshot): BucketRows {
  const buckets = snapshot.fetched.values()
  const pending = { events: pendingEvents(snapshot), payouts: [] }

  return joined([...buckets, snapshot.accepted, pending])
}

function predictionRows(snapshot: RewardSnapshot): BucketRows {
  const history = historyRows(snapshot)
  const predicted = { events: [], payouts: pendingPayouts(snapshot) }

  return joined([history, predicted])
}

function hasId(row: unknown, id: string): boolean {
  return isPlainObject(row) && row.id === id
}

function isKnown(snapshot: RewardSnapshot, id: string): boolean {
  const { events } = historyRows(snapshot)

  return events.some((row) => hasId(row, id))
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

export function withState(snapshot: RewardSnapshot, state: RewardState): RewardSnapshot {
  return { ...snapshot, state }
}

export function predict(
  snapshot: RewardSnapshot,
  event: RewardEvent,
  buckets_loaded: boolean
): Payout[] | undefined {
  if (!buckets_loaded) return isKnown(snapshot, event.id) ? undefined : []

  const rows = predictionRows(snapshot)
  const result = applyBatch(rows, { events: [event], skipped: [] })

  if (result.duplicates.length > 0) return undefined

  return result.newPayouts
}

export function withReported(
  snapshot: RewardSnapshot,
  event: RewardEvent,
  predicted: readonly Payout[]
): RewardSnapshot {
  return { ...snapshot, pending: [...snapshot.pending, { event, predicted }] }
}

export function unsentEvents(snapshot: RewardSnapshot): RewardEvent[] {
  return pendingEvents(snapshot)
}

function withAccepted({ events, payouts }: Accepted, event: RewardEvent, outcome: EventOutcome) {
  if (outcome.outcome === 'skipped') return { events, payouts }

  return { events: [...events, event], payouts: [...payouts, ...outcome.payouts] }
}

function withOutcome(
  snapshot: RewardSnapshot,
  event_id: string,
  response: ConfirmResponse
): RewardSnapshot {
  const outcome = response.events[event_id]
  const entry = snapshot.pending.find(({ event }) => event.id === event_id)

  if (!outcome || !entry) return snapshot

  const pending = snapshot.pending.filter((other) => other !== entry)
  const accepted = withAccepted(snapshot.accepted, entry.event, outcome)

  return { ...snapshot, accepted, pending }
}

export function withConfirmed(
  snapshot: RewardSnapshot,
  sent: readonly RewardEvent[],
  response: ConfirmResponse
): RewardSnapshot {
  const settled = sent.reduce((next, { id }) => withOutcome(next, id, response), snapshot)

  return withState(settled, response.state)
}

export function shownState(snapshot: RewardSnapshot): RewardState | undefined {
  const { state } = snapshot

  if (!state) return undefined

  const predicted = pendingPayouts(snapshot)

  return predicted.reduce((shown, { amount }) => addPaperclips(shown, amount), state)
}

export function bucketView(snapshot: RewardSnapshot, bucket: RewardKey): BucketView | undefined {
  if (!isLoaded(snapshot, bucket)) return undefined

  const rows = historyRows(snapshot)
  const { history } = applyBatch(rows, NO_EVENTS)
  const events = [...(history.eventsByBucket[bucket] ?? [])]
  const ids = events.map(({ id }) => id)
  const event_ids = new Set(ids)
  const inBucket = ({ event_id }: Payout) => event_ids.has(event_id)
  const confirmed = history.payouts.filter(inBucket).map(confirmedGrant)
  const predicted = pendingPayouts(snapshot).filter(inBucket).map(predictedGrant)

  return { events, grants: [...confirmed, ...predicted] }
}
