import { addPaperclips, clipsCrossed, totalOf } from '@shared/currency'
import {
  applyBatch,
  bucketOf,
  bucketTotals,
  payoutKey,
  readBucket,
  uniqueBy,
  type BatchResult,
  type BucketFields,
  type BucketRows,
  type BucketTotals,
  type ConfirmResponse,
  type EventOutcome,
  type EventType,
  type LandedPayout,
  type Payout,
  type RewardEvent,
  type RewardKey,
  type RewardState
} from '@shared/rewards'

export type SnapshotPayout = LandedPayout & { confirmed: boolean }

export type EarnedReward = Omit<LandedPayout, 'event_id'> & {
  event: RewardEvent
  clips: number
}

type PredictedRows = {
  events: readonly RewardEvent[]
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
  predicted: NO_ROWS
}

function confirmedPayout(payout: LandedPayout): SnapshotPayout {
  return { ...payout, confirmed: true }
}

function predictedPayout(payout: LandedPayout): SnapshotPayout {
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

function withoutEvent({ events, payouts }: PredictedRows, event_id: string): PredictedRows {
  return {
    events: events.filter(({ id }) => id !== event_id),
    payouts: payouts.filter((payout) => payout.event_id !== event_id)
  }
}

function withoutHeld(predicted: PredictedRows, confirmed: BucketRows): PredictedRows {
  const { duplicates } = applyBatch(confirmed, { events: [...predicted.events], skipped: [] })

  return duplicates.reduce(withoutEvent, predicted)
}

export function withBucket(
  snapshot: RewardSnapshot,
  bucket: RewardKey,
  rows: BucketRows
): RewardSnapshot {
  const loaded = new Set(snapshot.loaded).add(bucket)
  const confirmed = joined(snapshot.confirmed, rows)
  const predicted = withoutHeld(snapshot.predicted, confirmed)

  return { loaded, confirmed, predicted }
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
  return sent.reduce((next, { id }) => withOutcome(next, id, response), snapshot)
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

  const confirmed = readBucket(snapshot.confirmed, bucket)
  const predicted = readBucket(snapshot.predicted, bucket)
  const all = [...confirmed.payouts.map(confirmedPayout), ...predicted.payouts.map(predictedPayout)]
  const payouts = uniqueBy(all, payoutKey)

  return {
    events: [...confirmed.events, ...predicted.events],
    payouts,
    totals: bucketTotals(payouts)
  }
}

export function eventBucketView<Type extends EventType>(
  snapshot: RewardSnapshot,
  type: Type,
  fields: BucketFields<Type>
): BucketView | undefined {
  const bucket = bucketOf(type, fields)

  return bucketView(snapshot, bucket)
}
