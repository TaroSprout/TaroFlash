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

function uniqueBy<Row>(rows: readonly Row[], keyOf: (row: Row) => string): Row[] {
  const byKey = new Map<string, Row>()

  for (const row of rows) {
    const key = keyOf(row)

    if (!byKey.has(key)) byKey.set(key, row)
  }

  return [...byKey.values()]
}

function eventId({ id }: RewardEvent): string {
  return id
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

  return { events: uniqueBy(parsed, eventId), payouts: uniqueBy(paid, payoutKey) }
}
