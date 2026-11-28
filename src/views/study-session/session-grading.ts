import { createEmptyCard, Rating, type FSRS, type Grade, type ReviewLog } from 'ts-fsrs'
import type { CardReviewResult } from '@type/study-session'
import { activeId, entryOf, isServing, passesOf } from './session-progress'
import { clipCounts } from './session-rewards'
import {
  advance,
  noChange,
  reserve,
  settleEnding,
  type ReviewEntry,
  type SaveStatus,
  type SessionEffect,
  type SessionRecord,
  type Transition
} from './session-record'

export type ScheduledGrade = {
  result: CardReviewResult
  review: Review
  prior: Review
  log: ReviewLog
}

export function scheduleGrade(
  card: Card,
  scheduler: FSRS,
  grade: Grade,
  now: Date
): ScheduledGrade {
  const prior = card.review ?? (createEmptyCard(now) as Review)
  const { card: review, log } = scheduler.next(prior, now, grade)

  const result: CardReviewResult = {
    card_id: card.id,
    deck_id: card.deck_id,
    is_new: (prior.reps ?? 0) === 0,
    before_interval: prior.scheduled_days ?? 0,
    after_interval: review.scheduled_days ?? 0,
    lapses: review.lapses ?? 0,
    passed: grade !== Rating.Again,
    rating: grade
  }

  return { result, review, prior, log }
}

export function grade(record: SessionRecord, scheduled: ScheduledGrade): Transition {
  const { card_id } = scheduled.result

  if (!canGrade(record, card_id)) return noChange(record)

  const entry: ReviewEntry = {
    card_id,
    result: scheduled.result,
    review: scheduled.review,
    prior: scheduled.prior,
    save: 'pending'
  }
  const others = record.entries.filter((existing) => existing.card_id !== card_id)
  const graded: SessionRecord = { ...record, entries: [...others, entry] }

  const clips = earnedClips(record, graded)
  const save = saveEffects(graded, scheduled)
  const advanced = advance(graded)

  return { record: advanced.record, effects: [...clips, ...save, ...advanced.effects] }
}

export function saveConfirmed(record: SessionRecord, card_id: number): Transition {
  return settleSave(record, card_id, 'saved')
}

export function saveFailed(record: SessionRecord, card_id: number, roll: number): Transition {
  const settled = settleSave(record, card_id, 'failed')

  if (settled.record === record) return settled

  const notice: SessionEffect = { kind: 'notify-save-failed', card_id }
  const failed = isServing(settled.record)
    ? reserve(settled.record, [card_id], [roll])
    : settled.record

  return { record: failed, effects: [notice, ...settled.effects] }
}

function canGrade(record: SessionRecord, card_id: number): boolean {
  return isServing(record) && activeId(record) === card_id
}

function earnedClips(before: SessionRecord, after: SessionRecord): SessionEffect[] {
  const passes_before = passesOf(before).length
  const passes_after = passesOf(after).length
  const earned = clipCounts(passes_before)
  const owed = clipCounts(passes_after)
  const counts = owed.slice(earned.length)

  return counts.map((count): SessionEffect => ({ kind: 'award-clip', count, recover: false }))
}

function saveEffects(record: SessionRecord, scheduled: ScheduledGrade): SessionEffect[] {
  const { card_id, deck_id } = scheduled.result

  if (deck_id === undefined) return []

  const vars = {
    card_id,
    deck_id,
    card: scheduled.review,
    log: scheduled.log,
    session_id: record.session_id
  }

  return [{ kind: 'save', vars }]
}

function settleSave(record: SessionRecord, card_id: number, save: SaveStatus): Transition {
  if (entryOf(record, card_id)?.save !== 'pending') return noChange(record)

  const entries = record.entries.map((entry) =>
    entry.card_id === card_id ? { ...entry, save } : entry
  )

  return settleEnding({ ...record, entries })
}
