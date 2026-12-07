import {
  createEmptyCard,
  Rating,
  State,
  TypeConvert,
  type FSRS,
  type Grade,
  type RecordLog
} from 'ts-fsrs'
import { loadoutOf } from '@shared/powerups'
import { difficultyFactor } from '@shared/rewards'
import type { CardReviewResult } from '@type/study-session'
import { activeId, entryOf, isServing } from './session-progress'
import { scoreAnswer } from './session-powerups'
import { advance, noChange, settleEnding } from './session-record'
import type { Forecast } from './session-round'
import type {
  ReviewEntry,
  SaveStatus,
  SessionEffect,
  SessionRecord,
  Transition
} from './session-record-types'
import type { ScheduledGrade } from './session-types'

const DAY_MS = 86_400_000
const FALLBACK_TARGET = 0.9
const NEW_CARD_RECALL = 0.5
const MIN_RECALL = 1e-6

export function scheduleGrade(
  card: Card,
  scheduler: FSRS,
  grade: Grade,
  now: Date
): ScheduledGrade {
  const prior = priorOf(card, now)
  const { card: review, log } = scheduler.next(prior, now, grade)
  const retrievability = recallAt(card, scheduler, now)
  const target = targetOf(scheduler)
  const weight = passWeight(retrievability)
  const difficulty = priorDifficulty(card)
  const difficulty_factor = difficultyFactor(difficulty)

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

  return {
    result,
    review,
    prior,
    log,
    retrievability,
    weight,
    difficulty_factor,
    target_retention: target
  }
}

export function forecastOf(card: Card, scheduler: FSRS, now: Date): Forecast {
  const recall = recallAt(card, scheduler, now)
  const difficulty = priorDifficulty(card)

  return { weight: passWeight(recall), difficulty_factor: difficultyFactor(difficulty) }
}

export function previewGrades(card: Card, scheduler: FSRS, now: Date): RecordLog {
  const prior = priorOf(card, now)

  return scheduler.repeat(prior, now)
}

export function grade(
  record: SessionRecord,
  scheduled: ScheduledGrade,
  rewarding: boolean
): Transition {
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
  const { passed, is_new, before_interval } = scheduled.result
  const { weight, difficulty_factor, target_retention } = scheduled
  const answer = {
    card_id,
    passed,
    weight,
    difficulty_factor,
    is_new,
    before_interval,
    target_retention
  }
  const loadout = rewarding ? loadoutOf(record.loadout) : []
  const score = scoreAnswer(record.score, answer, loadout)
  const graded: SessionRecord = { ...record, entries: [...others, entry], score }

  const save = saveEffects(graded, scheduled)
  const advanced = advance(graded)

  return {
    record: advanced.record,
    effects: [...save, ...advanced.effects],
    facts: advanced.facts
  }
}

export function saveConfirmed(record: SessionRecord, card_id: number): Transition {
  return settleSave(record, card_id, 'saved')
}

export function saveFailed(record: SessionRecord, card_id: number): Transition {
  const settled = settleSave(record, card_id, 'failed')

  if (settled.record === record) return settled

  const notice: SessionEffect = { kind: 'notify-save-failed', card_id }

  return { ...settled, effects: [notice, ...settled.effects] }
}

export function passWeight(recall: number | undefined): number {
  const known = recall !== undefined && Number.isFinite(recall) ? recall : NEW_CARD_RECALL
  const floored = Math.max(MIN_RECALL, known)
  const clamped = Math.min(1, floored)

  if (clamped === 1) return 0

  return -Math.log(clamped)
}

function priorOf(card: Card, now: Date): Review {
  return card.review ?? (createEmptyCard(now) as Review)
}

function recallAt(card: Card, scheduler: FSRS, now: Date): number | undefined {
  const review = card.review

  if (!review || TypeConvert.state(review.state) === State.New) return undefined
  if (!review.last_review || !(review.stability > 0)) return undefined

  const last_review = new Date(review.last_review).getTime()
  const now_ms = now.getTime()
  const elapsed_days = Math.max(0, (now_ms - last_review) / DAY_MS)
  const recall = scheduler.forgetting_curve(elapsed_days, review.stability)

  return Number.isFinite(recall) ? recall : undefined
}

function priorDifficulty(card: Card): number | undefined {
  const review = card.review

  if (!review || TypeConvert.state(review.state) === State.New) return undefined

  return Number.isFinite(review.difficulty) ? review.difficulty : undefined
}

function targetOf(scheduler: FSRS): number {
  const target = scheduler.parameters.request_retention

  return Number.isFinite(target) ? target : FALLBACK_TARGET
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
