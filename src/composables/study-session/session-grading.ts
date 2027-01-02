import { Rating, type FSRS, type Grade } from 'ts-fsrs'
import { priorOf, recallChanceOf } from '@/utils/review-pacing/forecast'
import { answerRound, type AnsweredRound } from './round'
import { standingOf } from './round-read'
import type { RoundAnswer } from './round-types'
import type { CardReviewResult, RoundScore } from '@type/study-session'
import { activeId, entryOf, isServing } from './session-progress'
import { advance, noChange, settleEnding } from './session-record'
import type {
  ReviewEntry,
  SaveStatus,
  SessionEffect,
  SessionRecord,
  Transition
} from './session-record-types'
import type { ScoredFact } from './session-facts'
import type { ScheduledGrade } from './session-types'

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
  const given = { card_id, passed: scheduled.result.passed }
  const answered = answerRound(record.round, given)
  const graded: SessionRecord = { ...record, entries: [...others, entry], round: answered.round }

  const save = saveEffects(graded, scheduled)
  const advanced = advance(graded)
  const scored = scoredFacts(record.round.score, answered, given)

  return {
    record: advanced.record,
    effects: [...save, ...advanced.effects],
    facts: [...scored, ...advanced.facts]
  }
}

export function saveConfirmed(record: SessionRecord, card_id: string): Transition {
  return settleSave(record, card_id, 'saved')
}

export function saveFailed(record: SessionRecord, card_id: string): Transition {
  const settled = settleSave(record, card_id, 'failed')

  if (settled.record === record) return settled

  const notice: SessionEffect = { kind: 'notify-save-failed', card_id }

  return { ...settled, effects: [notice, ...settled.effects] }
}

function canGrade(record: SessionRecord, card_id: string): boolean {
  return isServing(record) && activeId(record) === card_id
}

function scoredFacts(
  before: RoundScore,
  { round, payout }: AnsweredRound,
  { card_id, passed }: RoundAnswer
): ScoredFact[] {
  const fired_on_fail = !passed && payout.steps.length > 0

  if (!fired_on_fail && !scoreMoved(before, round.score)) return []

  return [{ kind: 'scored', card_id, passed, payout, standing: standingOf(round) }]
}

function scoreMoved(before: RoundScore, after: RoundScore): boolean {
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

function settleSave(record: SessionRecord, card_id: string, save: SaveStatus): Transition {
  if (entryOf(record, card_id)?.save !== 'pending') return noChange(record)

  const entries = record.entries.map((entry) =>
    entry.card_id === card_id ? { ...entry, save } : entry
  )

  return settleEnding({ ...record, entries })
}
