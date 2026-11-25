import {
  applyBatch,
  bucketsFor,
  PAPERCLIP,
  type ConfirmResponse,
  type Payout,
  type RewardEvent,
  type RewardKey,
  type RewardState
} from '@shared/rewards'
import type { RewardBucket } from '@/api/rewards'

export type HeldGrant = Payout & { confirmed: boolean }

export type HeldRewards = {
  buckets: readonly RewardKey[]
  events: readonly RewardEvent[]
  unconfirmed: readonly string[]
  grants: readonly HeldGrant[]
}

export type BucketView = {
  events: RewardEvent[]
  grants: HeldGrant[]
}

export const EMPTY_REWARDS: HeldRewards = { buckets: [], events: [], unconfirmed: [], grants: [] }

function grantKey({ rule_key, occasion }: Payout): string {
  return `${rule_key}\u0000${occasion}`
}

function confirmedGrant(payout: Payout): HeldGrant {
  return { ...payout, confirmed: true }
}

function predictedGrant(payout: Payout): HeldGrant {
  return { ...payout, confirmed: false }
}

function isUnpaidIn(held: HeldRewards) {
  const keys = held.grants.map(grantKey)
  const paid = new Set(keys)

  return (payout: Payout): boolean => {
    const key = grantKey(payout)

    return !paid.has(key)
  }
}

function isInBucket(bucket: RewardKey) {
  return (event: RewardEvent): boolean => bucketsFor([event]).includes(bucket)
}

export function isKnown(held: HeldRewards, event_id: string): boolean {
  return held.events.some(({ id }) => id === event_id)
}

export function isHeld(held: HeldRewards, bucket: RewardKey): boolean {
  return held.buckets.includes(bucket)
}

export function withBucket(held: HeldRewards, bucket: RewardKey, rows: RewardBucket): HeldRewards {
  const events = rows.events.filter(({ id }) => !isKnown(held, id))
  const isUnpaid = isUnpaidIn(held)
  const payouts = rows.payouts.filter(isUnpaid)
  const grants = payouts.map(confirmedGrant)

  return {
    ...held,
    buckets: [...held.buckets, bucket],
    events: [...events, ...held.events],
    grants: [...held.grants, ...grants]
  }
}

export function predict(held: HeldRewards, event: RewardEvent): Payout[] {
  const rows = { events: held.events, payouts: held.grants }
  const result = applyBatch(rows, { events: [event], skipped: [] })

  return result.newPayouts
}

export function withReported(
  held: HeldRewards,
  event: RewardEvent,
  predicted: readonly Payout[]
): HeldRewards {
  const grants = predicted.map(predictedGrant)

  return {
    ...held,
    events: [...held.events, event],
    unconfirmed: [...held.unconfirmed, event.id],
    grants: [...held.grants, ...grants]
  }
}

export function unsentEvents(held: HeldRewards): RewardEvent[] {
  const unconfirmed = new Set(held.unconfirmed)

  return held.events.filter(({ id }) => unconfirmed.has(id))
}

function withoutEvent(held: HeldRewards, event_id: string): HeldRewards {
  return {
    ...held,
    events: held.events.filter(({ id }) => id !== event_id),
    unconfirmed: held.unconfirmed.filter((id) => id !== event_id),
    grants: held.grants.filter((grant) => grant.event_id !== event_id)
  }
}

function withOutcome(held: HeldRewards, event_id: string, response: ConfirmResponse): HeldRewards {
  const outcome = response.events[event_id]

  if (!outcome || !isKnown(held, event_id)) return held

  const rest = withoutEvent(held, event_id)

  if (outcome.outcome === 'skipped') return rest

  const paid = outcome.payouts.map(confirmedGrant)

  return { ...rest, events: held.events, grants: [...rest.grants, ...paid] }
}

export function withConfirmed(
  held: HeldRewards,
  sent: readonly RewardEvent[],
  response: ConfirmResponse
): HeldRewards {
  return sent.reduce((next, { id }) => withOutcome(next, id, response), held)
}

function predictedAmount(held: HeldRewards): number {
  const predicted = held.grants.filter(({ confirmed }) => !confirmed)

  return predicted.reduce((sum, { amount }) => sum + amount, 0)
}

export function shownState(confirmed: RewardState, held: HeldRewards): RewardState {
  const total = confirmed.balance * PAPERCLIP + confirmed.remainder + predictedAmount(held)

  return { balance: Math.floor(total / PAPERCLIP), remainder: total % PAPERCLIP }
}

export function bucketView(held: HeldRewards, bucket: RewardKey): BucketView | undefined {
  if (!isHeld(held, bucket)) return undefined

  const inBucket = isInBucket(bucket)
  const events = held.events.filter(inBucket)
  const event_ids = events.map(({ id }) => id)
  const ids = new Set(event_ids)
  const grants = held.grants.filter(({ event_id }) => ids.has(event_id))

  return { events, grants }
}
