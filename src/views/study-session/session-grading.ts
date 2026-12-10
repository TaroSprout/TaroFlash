import { createEmptyCard, Rating, State, TypeConvert, type FSRS, type Grade } from 'ts-fsrs'
import { difficultyFactor, isHardCard } from '@shared/rewards'
import type { CardReviewResult } from '@type/study-session'
import { activeId, entryOf, isServing } from './session-progress'
import { NO_PAYOUT, playAnswer, type PlayedAnswer } from './session-powerups'
import { advance, noChange, settleEnding } from './session-record'
import type {
  DealtCard,
  Payout,
  ReviewEntry,
  SaveStatus,
  SessionEffect,
  SessionRecord,
  SessionScore,
  Transition
} from './session-record-types'
import type { SessionFact } from './session-facts'
import type { ScheduledGrade } from './session-types'

const DAY_MS = 86_400_000
const FALLBACK_TARGET = 0.9
const NEW_CARD_RECALL = 0.5
const MIN_RECALL = 1e-6

const SCORE_MOVED: SessionFact = { kind: 'score-moved' }

export function scheduleGrade(
  card: Card,
  scheduler: FSRS,
  grade: Grade,
  now: Date
): Omit<ScheduledGrade, 'play'> {
  const prior = priorOf(card, now)
  const { card: review, log } = scheduler.next(prior, now, grade)
  const retrievability = recallChanceOf(card, scheduler, now)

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

export function forecastOf(card: Card, scheduler: FSRS, now: Date): DealtCard {
  const prior = priorOf(card, now)
  const recall = recallChanceOf(card, scheduler, now)
  const difficulty = difficultyOf(card)
  const is_new = (prior.reps ?? 0) === 0

  return {
    weight: passWeight(recall),
    difficulty_factor: difficultyFactor(difficulty),
    foil: foilOf(card),
    overdue: !is_new && isOverdue(card, now),
    lapsed: !is_new && isLapsed(card),
    hard: isHardCard(difficulty),
    is_new,
    before_interval: prior.scheduled_days ?? 0,
    target_retention: targetOf(scheduler)
  }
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
  const { score, powerups, payout } = playedAnswer(record, scheduled.result)
  const graded: SessionRecord = { ...record, entries: [...others, entry], score, powerups }

  const save = saveEffects(graded, scheduled)
  const advanced = advance(graded)
  const fired = failFired(scheduled.result, payout)
  const moved = scoreMoved(record.score, graded.score) ? [SCORE_MOVED] : []

  return {
    record: advanced.record,
    effects: [...save, ...advanced.effects],
    facts: [...fired, ...moved, ...advanced.facts]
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

export function recallChanceOf(card: Card, scheduler: FSRS, now: Date): number | undefined {
  const review = card.review

  if (!review || TypeConvert.state(review.state) === State.New) return undefined
  if (!review.last_review || !(review.stability > 0)) return undefined

  const last_review = new Date(review.last_review).getTime()
  const now_ms = now.getTime()
  const elapsed_days = Math.max(0, (now_ms - last_review) / DAY_MS)
  const recall = scheduler.forgetting_curve(elapsed_days, review.stability)

  return Number.isFinite(recall) ? recall : undefined
}

function foilOf(card: Card): boolean {
  return card.mods?.some((mod) => mod.key === 'foil') ?? false
}

function isOverdue(card: Card, now: Date): boolean {
  if (!card.review?.due) return false

  const due = new Date(card.review.due)
  const due_ms = due.getTime()

  if (Number.isNaN(due_ms)) return false

  return localDayOf(due) < localDayOf(now)
}

function localDayOf(date: Date): number {
  const year = date.getFullYear()
  const month = date.getMonth()
  const day = date.getDate()
  const midnight = new Date(year, month, day)

  return midnight.getTime()
}

function isLapsed(card: Card): boolean {
  return card.last_rating === Rating.Again
}

export function difficultyOf(card: Card): number | undefined {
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

function playedAnswer(record: SessionRecord, { card_id, passed }: CardReviewResult): PlayedAnswer {
  const dealt = record.dealt[card_id]
  const { score, powerups } = record

  if (!dealt) return { score, powerups, payout: NO_PAYOUT }

  return playAnswer(record, { ...dealt, card_id, passed })
}

function failFired({ card_id, passed }: CardReviewResult, { firings }: Payout): SessionFact[] {
  if (passed || firings.length === 0) return []

  return [{ kind: 'fail-fired', card_id, firings }]
}

function scoreMoved(before: SessionScore, after: SessionScore): boolean {
  return before.points !== after.points || before.fortune !== after.fortune
}

function saveEffects(record: SessionRecord, scheduled: ScheduledGrade): SessionEffect[] {
  const { card_id, deck_id } = scheduled.result

  if (deck_id === undefined) return []

  const vars = {
    card_id,
    deck_id,
    card: scheduled.review,
    log: scheduled.log,
    play: scheduled.play,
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
