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

export function parseBucketRows({ events, payouts }: BucketRows): Parsed {
  return {
    events: events.flatMap(eventsIn),
    payouts: payouts.flatMap((row) => parsePayout(row) ?? [])
  }
}
