import { endRound, equipRound } from './round'
import type { RoundEnding, RoundLoadout } from './round-types'
import type { RoundResult } from '@type/study-session'
import { activeId, hasPendingSaves, isServing } from './session-progress'
import { settledOutcome, type RoundOutcome } from './session-outcome'
import { spendFact, type SessionFact } from './session-facts'
import type {
  RestoreInput,
  ReviewEntry,
  SeedInput,
  SessionEffect,
  SessionRecord,
  Transition
} from './session-record-types'

export const SUMMARY_HOLD_MS = 1000

const HOLD: SessionEffect = { kind: 'hold', ms: SUMMARY_HOLD_MS }

export function seed({ session_id, deck_ids, queue, sides, round }: SeedInput): Transition {
  const record: SessionRecord = {
    session_id,
    deck_ids,
    queue,
    phase: 'cover',
    entries: [],
    sides,
    closed: false,
    round
  }

  return served(record, [])
}

export function restore({ entries, completed, ...seeded }: RestoreInput): Transition {
  const record: SessionRecord = {
    ...seeded,
    phase: 'cover',
    entries: entries.map(failIfPending)
  }

  if (completed) return enterSummary(record)
  if (activeId(record) === null) return finish(record)

  return served(record, [])
}

export function start(record: SessionRecord, loadout: RoundLoadout): Transition {
  if (record.phase !== 'cover') return noChange(record)

  const round = equipRound(record.round, loadout)
  const studying: SessionRecord = { ...record, phase: 'studying', round }
  const card_id = activeId(studying)
  const facts: SessionFact[] = card_id === null ? [] : [{ kind: 'study-started', card_id }]

  return { record: studying, effects: [], facts }
}

export function stop(record: SessionRecord): Transition {
  if (record.phase !== 'studying') return noChange(record)

  return finish(record)
}

export function closeConfirmed(record: SessionRecord, session_id: string): Transition {
  if (record.closed || record.session_id !== session_id) return noChange(record)

  return noChange({ ...record, closed: true })
}

export function holdExpired(record: SessionRecord): Transition {
  if (record.phase !== 'ending') return noChange(record)

  const pending = record.entries.filter((entry) => entry.save === 'pending')
  const notices = pending.map(
    ({ card_id }): SessionEffect => ({ kind: 'notify-save-failed', card_id })
  )
  const entries = record.entries.map(failIfPending)
  const ended = enterSummary({ ...record, entries })

  return { record: ended.record, effects: [...notices, ...ended.effects], facts: ended.facts }
}

export function drop(record: SessionRecord, card_id: string): Transition {
  if (!record.queue.includes(card_id)) return noChange(record)

  const was_active = activeId(record) === card_id
  const queue = record.queue.filter((id) => id !== card_id)
  const dropped = { ...record, queue }

  if (!was_active || !isServing(dropped)) return noChange(dropped)

  return advance(dropped)
}

export function advance(record: SessionRecord): Transition {
  if (activeId(record) !== null) return served(record, [])

  return finish(record)
}

export function settleEnding(record: SessionRecord): Transition {
  if (record.phase !== 'ending' || hasPendingSaves(record)) return noChange(record)

  return enterSummary(record)
}

export function noChange(record: SessionRecord): Transition {
  return { record, effects: [], facts: [] }
}

function served(record: SessionRecord, facts: SessionFact[]): Transition {
  const card_id = activeId(record)
  const serving: SessionFact[] = card_id === null ? [] : [{ kind: 'card-served', card_id }]

  return { record, effects: [], facts: [...facts, ...serving] }
}

function finish(record: SessionRecord): Transition {
  const round_ending = roundEndingOf(record)
  const ended = endRound(record.round, round_ending)
  const ending: SessionRecord = { ...record, phase: 'ending', round: ended }
  const outcome = settledOutcome(ending, round_ending)
  const banked = outcomeFacts(outcome)
  const round = roundEffects(ending, outcome.result)

  if (hasPendingSaves(ending)) return { record: ending, effects: [...round, HOLD], facts: banked }

  const summary = enterSummary(ending)

  return { ...summary, effects: [...round, ...summary.effects], facts: banked }
}

function roundEndingOf(record: SessionRecord): RoundEnding {
  return { played_out: activeId(record) === null }
}

function enterSummary(record: SessionRecord): Transition {
  const summary: SessionRecord = { ...record, phase: 'summary' }

  return {
    record: summary,
    effects: [{ kind: 'flush', deck_ids: summary.deck_ids }, ...closeEffects(summary)],
    facts: []
  }
}

function outcomeFacts({ bonuses, spends, loot }: RoundOutcome): SessionFact[] {
  const banked = bonuses.map(({ key, clips }): SessionFact => ({ kind: 'bank-score', key, clips }))
  const spent = spends.map(spendFact)
  const looted = loot.map((key, index): SessionFact => ({ kind: 'grant-loot', key, index }))

  return [...banked, ...spent, ...looted]
}

function roundEffects({ session_id, entries }: SessionRecord, round: RoundResult): SessionEffect[] {
  if (!entries.length) return []

  return [{ kind: 'record-round', session_id, round }]
}

function closeEffects(record: SessionRecord): SessionEffect[] {
  return record.closed ? [] : [{ kind: 'close', session_id: record.session_id }]
}

function failIfPending(entry: ReviewEntry): ReviewEntry {
  if (entry.save !== 'pending') return entry

  return { ...entry, save: 'failed' }
}
