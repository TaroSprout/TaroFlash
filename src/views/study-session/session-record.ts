import type { SaveReviewVars } from '@/api/reviews'
import type { CardReviewResult } from '@type/study-session'
import { activeId, bonusLevelOf, hasPendingSaves, isServing, passesOf } from './session-progress'
import { clipCounts } from './session-rewards'

export type SessionPhase = 'cover' | 'studying' | 'ending' | 'summary'

export type SaveStatus = 'pending' | 'saved' | 'failed'

export type FaceSide = 'front' | 'back'

export type RolledSides = Readonly<Record<number, FaceSide>>

export type ReviewEntry = {
  card_id: number
  result: CardReviewResult
  review: Review
  prior: Review
  save: SaveStatus
}

export type SessionRecord = {
  session_id: string
  deck_ids: number[]
  queue: number[]
  phase: SessionPhase
  entries: ReviewEntry[]
  sides: RolledSides
  closed: boolean
}

export type SessionEffect =
  | { kind: 'save'; vars: SaveReviewVars }
  | { kind: 'notify-save-failed'; card_id: number }
  | { kind: 'hold' }
  | { kind: 'flush' }
  | { kind: 'close' }
  | { kind: 'award-clip'; count: number; recover: boolean }
  | { kind: 'award-bonus'; level: number; recover: boolean }

export type Transition = {
  record: SessionRecord
  effects: SessionEffect[]
}

export type SessionStep = (record: SessionRecord) => Transition

export type SeedInput = {
  session_id: string
  deck_ids: number[]
  queue: number[]
  sides: RolledSides
}

export type RestoreInput = SeedInput & {
  entries: ReviewEntry[]
  closed: boolean
  completed: boolean
  rolls: number[]
}

const HOLD: SessionEffect = { kind: 'hold' }
const FLUSH: SessionEffect = { kind: 'flush' }
const CLOSE: SessionEffect = { kind: 'close' }

export function seed({ session_id, deck_ids, queue, sides }: SeedInput): Transition {
  const record: SessionRecord = {
    session_id,
    deck_ids,
    queue,
    phase: 'cover',
    entries: [],
    sides,
    closed: false
  }

  if (activeId(record) !== null) return noChange(record)

  return enterSummary(record)
}

export function restore({ entries, completed, rolls, ...seeded }: RestoreInput): Transition {
  const settled = entries.map(failIfPending)
  const record: SessionRecord = { ...seeded, phase: 'cover', entries: settled }
  const clips = recoveredClips(record)

  if (completed) return recoveredSummary(record, clips)
  if (activeId(record) !== null) return { record: reserveFailed(record, rolls), effects: clips }

  const ended = enterSummary(record)

  return { record: ended.record, effects: [...clips, ...ended.effects] }
}

export function start(record: SessionRecord): Transition {
  if (record.phase !== 'cover') return noChange(record)

  return noChange({ ...record, phase: 'studying' })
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

  return { record: ended.record, effects: [...notices, ...ended.effects] }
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
  if (activeId(record) !== null) return noChange(record)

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
  return { record, effects: [] }
}

function finish(record: SessionRecord): Transition {
  const ending: SessionRecord = { ...record, phase: 'ending' }

  if (hasPendingSaves(ending)) return { record: ending, effects: [HOLD] }

  return enterSummary(ending)
}

function enterSummary(record: SessionRecord): Transition {
  const summary: SessionRecord = { ...record, phase: 'summary' }
  const bonus = bonusEffects(summary, false)

  return { record: summary, effects: [FLUSH, ...closeEffects(summary), ...bonus] }
}

function recoveredSummary(record: SessionRecord, clips: SessionEffect[]): Transition {
  const summary: SessionRecord = { ...record, phase: 'summary' }
  const bonus = bonusEffects(summary, true)

  return { record: summary, effects: [...clips, ...bonus, FLUSH, ...closeEffects(summary)] }
}

function closeEffects(record: SessionRecord): SessionEffect[] {
  return record.closed ? [] : [CLOSE]
}

function recoveredClips(record: SessionRecord): SessionEffect[] {
  const pass_count = passesOf(record).length
  const counts = clipCounts(pass_count)

  return counts.map((count): SessionEffect => ({ kind: 'award-clip', count, recover: true }))
}

function bonusEffects(record: SessionRecord, recover: boolean): SessionEffect[] {
  const level = bonusLevelOf(record)

  if (level <= 0) return []

  return [{ kind: 'award-bonus', level, recover }]
}

function reserveFailed(record: SessionRecord, rolls: readonly number[]): SessionRecord {
  const failed = record.entries.filter((entry) => entry.save === 'failed')
  const card_ids = failed.map((entry) => entry.card_id)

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
