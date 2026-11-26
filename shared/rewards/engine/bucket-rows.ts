import { isPlainObject } from '@shared/guards.ts'
import { eventsOf, parseEvent, type RewardEvent } from '@shared/rewards/events/index.ts'
import { parsePayout, payoutKey, type Payout } from '@shared/rewards/payouts/index.ts'

export type BucketRows = {
  events: readonly unknown[]
  payouts: readonly unknown[]
}

type Parsed = {
  events: RewardEvent[]
  payouts: Payout[]
}

function eventsIn(row: unknown): RewardEvent[] {
  const parsed = parseEvent(row)

  return eventsOf(parsed)
}

function uniqueById(events: readonly RewardEvent[]): RewardEvent[] {
  const byId = new Map<string, RewardEvent>()

  for (const event of events) if (!byId.has(event.id)) byId.set(event.id, event)

  return [...byId.values()]
}

function uniqueByKey(payouts: readonly Payout[]): Payout[] {
  const byKey = new Map<string, Payout>()

  for (const payout of payouts) {
    const key = payoutKey(payout)

    if (!byKey.has(key)) byKey.set(key, payout)
  }

  return [...byKey.values()]
}

function payoutsIn(row: unknown): Payout[] {
  const payout = parsePayout(row)

  return payout ? [payout] : []
}

export function parseBucket(raw: unknown): BucketRows | null {
  if (!isPlainObject(raw)) return null

  const { events, payouts } = raw

  if (!Array.isArray(events) || !Array.isArray(payouts)) return null

  return { events, payouts }
}

export function parseBucketRows({ events, payouts }: BucketRows): Parsed {
  const parsed = events.flatMap(eventsIn)
  const paid = payouts.flatMap(payoutsIn)

  return { events: uniqueById(parsed), payouts: uniqueByKey(paid) }
}
