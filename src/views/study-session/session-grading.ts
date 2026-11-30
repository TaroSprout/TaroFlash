import {
  createEmptyCard,
  Rating,
  type FSRS,
  type Grade,
  type RecordLog,
  type ReviewLog
} from 'ts-fsrs'
import type { CardReviewResult } from '@type/study-session'
import { activeId, entryOf, isServing } from './session-progress'
import { earnedAwards, reviewRetrievability } from './session-rewards'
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
  retrievability?: number
}

export function scheduleGrade(
  card: Card,
  scheduler: FSRS,
  grade: Grade,
  now: Date
): ScheduledGrade {
  const prior = priorOf(card, now)
  const { card: review, log } = scheduler.next(prior, now, grade)
  const retrievability = reviewRetrievability(card, scheduler, now)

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

  return { result, review, prior, log, retrievability }
}

export function previewGrades(card: Card, scheduler: FSRS, now: Date): RecordLog {
  const prior = priorOf(card, now)

  return scheduler.repeat(prior, now)
}

export function grade(record: SessionRecord, scheduled: ScheduledGrade): Transition {
  const { card_id } = scheduled.result

  if (!canGrade(record, card_id)) return noChange(record)

  const entry: ReviewEntry = {
    card_id,
    result: scheduled.result,
    review: scheduled.review,
    prior: scheduled.prior,
    save: 'pending',
    retrievability: scheduled.retrievability
  }
  const others = record.entries.filter((existing) => existing.card_id !== card_id)
  const answers = [...record.answers, { card_id, passed: scheduled.result.passed }]
  const graded: SessionRecord = { ...record, entries: [...others, entry], answers }

  const { awarded, facts: awards } = earnedAwards(record, graded)
  const save = saveEffects(graded, scheduled)
  const advanced = advance({ ...graded, awarded })

  return {
    record: advanced.record,
    effects: [...save, ...advanced.effects],
    facts: [...awards, ...advanced.facts]
  }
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

  return { record: failed, effects: [notice, ...settled.effects], facts: settled.facts }
}

function priorOf(card: Card, now: Date): Review {
  return card.review ?? (createEmptyCard(now) as Review)
}

function canGrade(record: SessionRecord, card_id: number): boolean {
  return isServing(record) && activeId(record) === card_id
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
