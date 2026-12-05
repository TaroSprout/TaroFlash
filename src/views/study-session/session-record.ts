import type { HandCharges, SlottedKey } from '@shared/powerups'
import { bankedClips } from '@shared/rewards'
import { validOffer } from './session-hand-play'
import { emptySessionScore, firedKeys } from './session-powerups'
import { activeId, hasPendingSaves, isServing } from './session-progress'
import type { SessionFact } from './session-facts'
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

export function seed({ session_id, deck_ids, queue, sides }: SeedInput): Transition {
  const record: SessionRecord = {
    session_id,
    deck_ids,
    queue,
    phase: 'cover',
    entries: [],
    score: emptySessionScore(),
    sides,
    closed: false,
    loadout: []
  }

  if (activeId(record) !== null) return served(record, [])

  return enterSummary(record)
}

export function restore({
  entries,
  score,
  loadout,
  completed,
  rolls,
  ...seeded
}: RestoreInput): Transition {
  const saved: SessionRecord = {
    ...seeded,
    phase: 'cover',
    entries,
    score: score ?? emptySessionScore(),
    loadout: loadout ?? []
  }
  const record: SessionRecord = { ...saved, entries: entries.map(failIfPending) }

  if (completed || activeId(record) === null) return enterSummary(record)

  const held = validOffer(saved)?.card_id
  const reserved = reserveFailed(record, rolls, held)

  return served(reserved, [])
}

export function start(
  record: SessionRecord,
  loadout: readonly SlottedKey[],
  charges: HandCharges
): Transition {
  if (record.phase !== 'cover') return noChange(record)

  const hand = record.hand ?? { charges: { ...charges }, played: [], offer: null }

  return noChange({ ...record, phase: 'studying', loadout: [...loadout], hand })
}

export function stop(record: SessionRecord): Transition {
  if (record.phase !== 'studying') return noChange(record)

  return finish(record)
}

export function closeConfirmed(record: SessionRecord): Transition {
  if (record.closed) return noChange(record)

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

export function drop(record: SessionRecord, card_id: number): Transition {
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

export function reserve(
  record: SessionRecord,
  card_ids: readonly number[],
  rolls: readonly number[]
): SessionRecord {
  const moving = card_ids.flatMap((id, index) =>
    record.queue.includes(id) ? [{ id, roll: rolls[index] }] : []
  )

  if (moving.length === 0) return record

  const rest = record.queue.filter((id) => !card_ids.includes(id))
  const active = activeId({ ...record, queue: rest })
  const queue = moving.reduce((placed, { id, roll }) => {
    const slot = slotAfter(placed, active, roll)

    return [...placed.slice(0, slot), id, ...placed.slice(slot)]
  }, rest)

  return { ...record, queue }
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
  const ending: SessionRecord = { ...record, phase: 'ending' }
  const banked = bankFacts(ending)

  if (hasPendingSaves(ending)) return { record: ending, effects: [HOLD], facts: banked }

  const summary = enterSummary(ending)

  return { ...summary, facts: banked }
}

function enterSummary(record: SessionRecord): Transition {
  const summary: SessionRecord = { ...record, phase: 'summary' }

  return {
    record: summary,
    effects: [{ kind: 'flush', deck_ids: summary.deck_ids }, ...closeEffects(summary)],
    facts: []
  }
}

function bankFacts(record: SessionRecord): SessionFact[] {
  const clips = bankedClips(record.score)
  const keys = firedKeys(record.score)
  const banked: SessionFact[] = clips > 0 ? [{ kind: 'bank-score', clips }] : []
  const spent: SessionFact[] = keys.length > 0 ? [{ kind: 'spend-charges', keys }] : []

  return [...banked, ...spent]
}

function closeEffects(record: SessionRecord): SessionEffect[] {
  return record.closed ? [] : [{ kind: 'close', session_id: record.session_id }]
}

function reserveFailed(
  record: SessionRecord,
  rolls: readonly number[],
  held: number | undefined
): SessionRecord {
  const failed = record.entries.filter((entry) => entry.save === 'failed')
  const card_ids = failed.map((entry) => entry.card_id).filter((id) => id !== held)

  return reserve(record, card_ids, rolls)
}

function slotAfter(queue: readonly number[], active: number | null, roll = 1): number {
  if (active === null) return queue.length

  const first = queue.indexOf(active) + 1
  const slots = queue.length - first + 1
  const slot = Math.floor(roll * slots)

  return first + Math.min(slot, slots - 1)
}

function failIfPending(entry: ReviewEntry): ReviewEntry {
  if (entry.save !== 'pending') return entry

  return { ...entry, save: 'failed' }
}
