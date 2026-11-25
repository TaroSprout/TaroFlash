import type { Payout } from '@shared/rewards/payouts/index.ts'

export type RewardState = {
  balance: number
  remainder: number
}

export type Outcome = 'recorded' | 'duplicate' | 'skipped'

export type EventOutcome = { outcome: Outcome; payouts: Payout[] }

export type ConfirmResponse = {
  state: RewardState
  events: Record<string, EventOutcome>
}

type CommittedOutcome = EventOutcome & { outcome: Exclude<Outcome, 'skipped'> }

export type CommitResult = RewardState & {
  events: Record<string, CommittedOutcome>
}

export const MEMBER_INACTIVE = 'RW001'

function skippedOutcome(id: string): [string, EventOutcome] {
  return [id, { outcome: 'skipped', payouts: [] }]
}

export function buildConfirmResponse(
  { events, balance, remainder }: CommitResult,
  skipped: readonly string[]
): ConfirmResponse {
  const entries = skipped.map(skippedOutcome)
  const outcomes: Record<string, EventOutcome> = Object.fromEntries(entries)

  return { state: { balance, remainder }, events: { ...outcomes, ...events } }
}
