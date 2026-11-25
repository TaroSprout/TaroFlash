import { isPlainObject } from '@shared/guards.ts'
import { eventsOf, parseEvent, type RewardEvent } from '@shared/rewards/events/index.ts'
import { parsePayout, type Payout } from '@shared/rewards/payouts/index.ts'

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

export function parseBucket(raw: unknown): BucketRows | null {
  if (!isPlainObject(raw)) return null

  const { events, payouts } = raw

  if (!Array.isArray(events) || !Array.isArray(payouts)) return null

  return { events, payouts }
}

export function parseBucketRows({ events, payouts }: BucketRows): Parsed {
  const parsed = events.flatMap(eventsIn)

  return {
    events: uniqueById(parsed),
    payouts: payouts.flatMap((row) => parsePayout(row) ?? [])
  }
}
