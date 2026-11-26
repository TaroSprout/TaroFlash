import { isFiniteNumber, isPlainObject } from '@shared/guards.ts'
import { parseLandedPayout, type LandedPayout } from '@shared/rewards/payouts/index.ts'

export type RewardState = {
  balance: number
  remainder: number
}

export type Outcome = 'recorded' | 'duplicate' | 'skipped'

const OUTCOMES: ReadonlySet<unknown> = new Set<Outcome>(['recorded', 'duplicate', 'skipped'])

export type EventOutcome = { outcome: Outcome; payouts: LandedPayout[] }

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

function isOutcome(value: unknown): value is Outcome {
  return OUTCOMES.has(value)
}

function parseState(raw: unknown): RewardState | null {
  if (!isPlainObject(raw)) return null

  const { balance, remainder } = raw

  if (!isFiniteNumber(balance) || !isFiniteNumber(remainder)) return null

  return { balance, remainder }
}

function isPayout(payout: LandedPayout | null): payout is LandedPayout {
  return payout !== null
}

function parsePayouts(raw: unknown): LandedPayout[] | null {
  if (!Array.isArray(raw)) return null

  const payouts = raw.map(parseLandedPayout)

  return payouts.every(isPayout) ? payouts : null
}

function parseOutcome(raw: unknown): EventOutcome | null {
  if (!isPlainObject(raw) || !isOutcome(raw.outcome)) return null

  const payouts = parsePayouts(raw.payouts)

  return payouts ? { outcome: raw.outcome, payouts } : null
}

type OutcomeEntry = [string, EventOutcome | null]

function isParsedEntry(entry: OutcomeEntry): entry is [string, EventOutcome] {
  return entry[1] !== null
}

function parseOutcomes(raw: unknown): Record<string, EventOutcome> | null {
  if (!isPlainObject(raw)) return null

  const entries = Object.entries(raw).map(([id, value]): OutcomeEntry => [id, parseOutcome(value)])

  return entries.every(isParsedEntry) ? Object.fromEntries(entries) : null
}

export function parseConfirmResponse(
  raw: unknown,
  sent_ids: readonly string[]
): ConfirmResponse | null {
  if (!isPlainObject(raw)) return null

  const state = parseState(raw.state)
  const events = parseOutcomes(raw.events)

  if (!state || !events) return null

  const covered = sent_ids.every((id) => Object.hasOwn(events, id))

  return covered ? { state, events } : null
}
