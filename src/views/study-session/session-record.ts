import { finish as finishPowerUps, startPowerUps } from '@shared/powerups'
import { bankedClips } from '@shared/rewards'
import { emptySessionScore } from './session-powerups'
import { activeId, hasPendingSaves, isServing } from './session-progress'
import { roundResult } from './session-round'
import type { SessionFact } from './session-facts'
import type {
  PowerUpStart,
  RestoreInput,
  ReviewEntry,
  SeedInput,
  SessionEffect,
  SessionRecord,
  Transition
} from './session-record-types'

export const SUMMARY_HOLD_MS = 1000

const HOLD: SessionEffect = { kind: 'hold', ms: SUMMARY_HOLD_MS }

export function seed({ session_id, deck_ids, queue, sides, target, dealt }: SeedInput): Transition {
  const record: SessionRecord = {
    session_id,
    deck_ids,
    queue,
    phase: 'cover',
    entries: [],
    score: emptySessionScore(),
    sides,
    closed: false,
    powerups: null,
    target,
    dealt
  }

  if (activeId(record) !== null) return served(record, [])

  return enterSummary(record)
}

export function restore({
  entries,
  score,
  powerups,
  completed,
  target,
  dealt,
  ...seeded
}: RestoreInput): Transition {
  const record: SessionRecord = {
    ...seeded,
    phase: 'cover',
    entries: entries.map(failIfPending),
    score: score ?? emptySessionScore(),
    powerups: powerups ?? null,
    target: target ?? null,
    dealt: dealt ?? {}
  }

  if (completed || activeId(record) === null) return enterSummary(record)

  return served(record, [])
}

export function start(record: SessionRecord, { equipped, charges }: PowerUpStart): Transition {
  if (record.phase !== 'cover') return noChange(record)

  const powerups = record.powerups ?? startPowerUps([...equipped], { ...charges })
  const studying: SessionRecord = { ...record, phase: 'studying', powerups }
  const card_id = activeId(studying)
  const facts: SessionFact[] = card_id === null ? [] : [{ kind: 'study-started', card_id }]

  return { record: studying, effects: [], facts }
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
  const round = roundEffects(ending)

  if (hasPendingSaves(ending)) return { record: ending, effects: [...round, HOLD], facts: banked }

  const summary = enterSummary(ending)

  return { ...summary, effects: [...round, ...summary.effects], facts: banked }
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
  const spends = record.powerups ? finishPowerUps(record.powerups) : []
  const keys = spends.map(({ key }) => key)
  const banked: SessionFact[] = clips > 0 ? [{ kind: 'bank-score', clips }] : []
  const spent: SessionFact[] = keys.length > 0 ? [{ kind: 'spend-charges', keys }] : []

  return [...banked, ...spent]
}

function roundEffects({ session_id, score, target, entries }: SessionRecord): SessionEffect[] {
  if (target === null || !entries.length) return []

  const round = roundResult({ target, points: score.points, fortune: score.fortune })

  return [{ kind: 'record-round', session_id, round }]
}

function closeEffects(record: SessionRecord): SessionEffect[] {
  return record.closed ? [] : [{ kind: 'close', session_id: record.session_id }]
}

function failIfPending(entry: ReviewEntry): ReviewEntry {
  if (entry.save !== 'pending') return entry

  return { ...entry, save: 'failed' }
}
