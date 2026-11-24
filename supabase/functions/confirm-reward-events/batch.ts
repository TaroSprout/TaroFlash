import { bucketsFor, evaluate, type Paid, type RewardEvent, type RewardKey } from '@shared/rewards'
import type { IncomingEvent } from './request.ts'
import { toRewardEvent } from './payload.ts'

export type HeldEvent = RewardEvent & { buckets: readonly RewardKey[] }

export type Loaded = {
  events: readonly HeldEvent[]
  paid: readonly Paid[]
}

export type Plan = {
  events: HeldEvent[]
  grants: Paid[]
  skipped: string[]
}

type Held = Partial<Record<RewardKey, RewardEvent[]>>

function hold(held: Held, event: RewardEvent, buckets: readonly RewardKey[]): void {
  for (const bucket of buckets) {
    held[bucket] = [...(held[bucket] ?? []), event]
  }
}

function heldFrom(events: readonly HeldEvent[]): Held {
  const held: Held = {}

  for (const { buckets, ...event } of events) hold(held, event as RewardEvent, buckets)

  return held
}

export function sentBuckets(incoming: readonly IncomingEvent[]): RewardKey[] {
  const events = incoming.flatMap((event) => toRewardEvent(event) ?? [])
  const names = events.flatMap(bucketsFor)

  return [...new Set(names)]
}

export function planBatch(incoming: readonly IncomingEvent[], loaded: Loaded): Plan {
  const held = heldFrom(loaded.events)
  const recorded = new Set(loaded.events.map(({ id }) => id))
  const paid = [...loaded.paid]
  const plan: Plan = { events: [], grants: [], skipped: [] }

  for (const sent of incoming) {
    const event = toRewardEvent(sent)

    if (!event) {
      plan.skipped.push(sent.id)
      continue
    }

    const buckets = bucketsFor(event)

    plan.events.push({ ...event, buckets })

    if (recorded.has(event.id)) continue

    const grants = evaluate(event, held, paid).map((grant) => ({ ...grant, event_id: event.id }))

    hold(held, event, buckets)
    recorded.add(event.id)
    paid.push(...grants)
    plan.grants.push(...grants)
  }

  return plan
}
