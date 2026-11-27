import type { RewardEvent } from '@shared/rewards/events/index.ts'
import { payoutKey, type LandedPayout } from '@shared/rewards/payouts/index.ts'
import { uniqueBy } from './bucket-rows.ts'
import { hasEvent, isPaid, type BucketContents, type LandedHistory } from './history.ts'

export type HeldRows = {
  events: readonly RewardEvent[]
  payouts: readonly LandedPayout[]
}

export type MergedPayout = LandedPayout & { confirmed: boolean }

export type MergedContents = {
  events: RewardEvent[]
  payouts: MergedPayout[]
}

function markedAs(confirmed: boolean) {
  return (payout: LandedPayout): MergedPayout => ({ ...payout, confirmed })
}

export function mergedContents(
  confirmed: BucketContents,
  predicted: BucketContents
): MergedContents {
  const asConfirmed = markedAs(true)
  const asPredicted = markedAs(false)
  const confirmedPayouts = confirmed.payouts.map(asConfirmed)
  const predictedPayouts = predicted.payouts.map(asPredicted)
  const payouts = uniqueBy([...confirmedPayouts, ...predictedPayouts], payoutKey)

  return { events: [...confirmed.events, ...predicted.events], payouts }
}

export function unheldRows(history: LandedHistory, predicted: HeldRows): HeldRows {
  const events = predicted.events.filter(({ id }) => !hasEvent(history, id))
  const ids = events.map(({ id }) => id)
  const event_ids = new Set(ids)
  const pending = predicted.payouts.filter(({ event_id }) => event_ids.has(event_id))
  const payouts = pending.filter((payout) => !isPaid(history, payout))
  const unchanged =
    events.length === predicted.events.length && payouts.length === predicted.payouts.length

  return unchanged ? predicted : { events, payouts }
}
