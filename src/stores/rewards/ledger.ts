import { addPaperclips, clipsCrossed, totalOf } from '@shared/currency'
import {
  applyBatch,
  bucketOf,
  bucketTotals,
  readMerged,
  reconcile,
  type BatchResult,
  type BucketFields,
  type BucketRows,
  type BucketTotals,
  type ConfirmResponse,
  type EventOutcome,
  type EventType,
  type LandedPayout,
  type MergedPayout,
  type Payout,
  type RewardEvent,
  type RewardKey,
  type RewardState
} from '@shared/rewards'

export type SnapshotPayout = MergedPayout

export type EarnedReward = Omit<LandedPayout, 'event_id'> & {
  event: RewardEvent
  clips: number
}

type PredictedRows = {
  events: readonly RewardEvent[]
  payouts: readonly LandedPayout[]
}

export type UnshownConfirmation = {
  event: RewardEvent
  payouts: readonly LandedPayout[]
}

type Landing = {
  state: RewardState
  payouts: LandedPayout[]
}

export type RewardSnapshot = {
  loaded: ReadonlySet<RewardKey>
  confirmed: BucketRows
  predicted: PredictedRows
  unshown: ReadonlySet<string>
}

export type BucketView = {
  events: RewardEvent[]
  payouts: SnapshotPayout[]
  totals: BucketTotals
}

const NO_ROWS = { events: [], payouts: [] }

export const EMPTY_SNAPSHOT: RewardSnapshot = {
  loaded: new Set(),
  confirmed: NO_ROWS,
  predicted: NO_ROWS,
  unshown: new Set()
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

function heldUnshown(unshown: ReadonlySet<string>, predicted: PredictedRows): ReadonlySet<string> {
  if (unshown.size === 0) return unshown

  const held_ids = predicted.events.map(({ id }) => id)
  const held = new Set(held_ids)
  const unshown_ids = [...unshown]
  const kept_ids = unshown_ids.filter((event_id) => held.has(event_id))
  const kept = new Set(kept_ids)

  if (kept.size === unshown.size) return unshown

  return kept
}

function withoutEvent({ events, payouts }: PredictedRows, event_id: string): PredictedRows {
  return {
    events: events.filter(({ id }) => id !== event_id),
    payouts: payouts.filter((payout) => payout.event_id !== event_id)
  }
}

export function withBucket(
  snapshot: RewardSnapshot,
  bucket: RewardKey,
  rows: BucketRows
): RewardSnapshot {
  const loaded = new Set(snapshot.loaded).add(bucket)
  const confirmed = joined(snapshot.confirmed, rows)
  const predicted = reconcile(confirmed, snapshot.predicted)
  const unshown = heldUnshown(snapshot.unshown, predicted)

  return { loaded, confirmed, predicted, unshown }
}

function landPayout({ state, payouts }: Landing, payout: Payout): Landing {
  const landed = { ...payout, before: totalOf(state) }

  return { state: addPaperclips(state, payout.amount), payouts: [...payouts, landed] }
}

function landed(payouts: readonly Payout[], shown: RewardState): LandedPayout[] {
  return payouts.reduce(landPayout, { state: shown, payouts: [] }).payouts
}

function newBatch(snapshot: RewardSnapshot, event: RewardEvent): BatchResult | undefined {
  const rows = joined(snapshot.confirmed, snapshot.predicted)
  const result = applyBatch(rows, { events: [event], skipped: [] })

  if (result.duplicates.length > 0) return undefined

  return result
}

export function predict(
  snapshot: RewardSnapshot,
  event: RewardEvent,
  shown: RewardState
): LandedPayout[] | undefined {
  const result = newBatch(snapshot, event)

  if (!result) return undefined

  const buckets = result.bucketsByEvent[event.id] ?? []
  const loaded = buckets.every((bucket) => isLoaded(snapshot, bucket))

  if (!loaded) return []

  return landed(result.newPayouts, shown)
}

function earnedBy(event: RewardEvent) {
  return ({ rule_key, occasion, amount, before }: LandedPayout): EarnedReward[] => {
    const clips = clipsCrossed(before, amount)

    if (clips <= 0) return []

    return [{ event, rule_key, occasion, amount, before, clips }]
  }
}

export function earnedRewards(
  event: RewardEvent,
  payouts: readonly LandedPayout[]
): EarnedReward[] {
  const earned = earnedBy(event)

  return payouts.flatMap(earned)
}

export function withReported(
  snapshot: RewardSnapshot,
  event: RewardEvent,
  payouts: readonly LandedPayout[]
): RewardSnapshot {
  const { predicted } = snapshot
  const events = [...predicted.events, event]

  return { ...snapshot, predicted: { events, payouts: [...predicted.payouts, ...payouts] } }
}

export function withUnpredicted(snapshot: RewardSnapshot, event: RewardEvent): RewardSnapshot {
  if (!newBatch(snapshot, event)) return snapshot

  return withReported(snapshot, event, [])
}

export function withUnshown(snapshot: RewardSnapshot, event: RewardEvent): RewardSnapshot {
  const next = withUnpredicted(snapshot, event)

  if (next === snapshot) return snapshot

  return { ...next, unshown: new Set(snapshot.unshown).add(event.id) }
}

function unshownOutcome(
  snapshot: RewardSnapshot,
  event_id: string,
  response: ConfirmResponse
): UnshownConfirmation[] {
  const outcome = response.events[event_id]
  const event = snapshot.predicted.events.find(({ id }) => id === event_id)

  if (!outcome || !event || !snapshot.unshown.has(event_id)) return []

  return [{ event, payouts: outcome.payouts }]
}

export function confirmedUnshown(
  snapshot: RewardSnapshot,
  sent: readonly RewardEvent[],
  response: ConfirmResponse
): UnshownConfirmation[] {
  return sent.flatMap(({ id }) => unshownOutcome(snapshot, id, response))
}

export function unsentEvents(snapshot: RewardSnapshot): RewardEvent[] {
  return [...snapshot.predicted.events]
}

function withAccepted(
  confirmed: BucketRows,
  event: RewardEvent,
  outcome: EventOutcome
): BucketRows {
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
  const next = sent.reduce((rows, { id }) => withOutcome(rows, id, response), snapshot)
  const predicted = reconcile(next.confirmed, next.predicted)
  const unshown = heldUnshown(next.unshown, predicted)

  if (predicted === next.predicted && unshown === next.unshown) return next

  return { ...next, predicted, unshown }
}

export function shownState(
  snapshot: RewardSnapshot,
  state: RewardState | undefined
): RewardState | undefined {
  if (!state) return undefined

  const { payouts } = snapshot.predicted

  return payouts.reduce((shown, { amount }) => addPaperclips(shown, amount), state)
}

export function bucketView(snapshot: RewardSnapshot, bucket: RewardKey): BucketView | undefined {
  if (!isLoaded(snapshot, bucket)) return undefined

  const { events, payouts } = readMerged(snapshot.confirmed, snapshot.predicted, bucket)

  return { events, payouts, totals: bucketTotals(payouts) }
}

export function eventBucketView<Type extends EventType>(
  snapshot: RewardSnapshot,
  type: Type,
  fields: BucketFields<Type>
): BucketView | undefined {
  const bucket = bucketOf(type, fields)

  return bucketView(snapshot, bucket)
}
