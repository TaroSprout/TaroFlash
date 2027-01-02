import { createEmptyCard, Rating, State, TypeConvert, type FSRS } from 'ts-fsrs'
import { isLearningAt, type TraitCard } from '@shared/card-traits'
import { cardHardness, isHardCard, passRisk, roundRecall } from '@shared/rewards'

export type CardForecast = TraitCard & {
  recall: number
  risk: number
  hardness: number
  foil: boolean
  lapsed: boolean
  target_retention: number
}

const DAY_MS = 86_400_000
const FALLBACK_TARGET = 0.9

export function forecastOf(card: Card, scheduler: FSRS, now: Date): CardForecast {
  const prior = priorOf(card, now)
  const recall = recallChanceOf(card, scheduler, now)
  const hardness = hardnessOf(card)
  const reviews = prior.reps ?? 0
  const is_new = reviews === 0

  return {
    recall: roundRecall(recall),
    risk: passRisk(recall),
    hardness,
    foil: foilOf(card),
    learning: isLearningAt(reviews),
    overdue: !is_new && isOverdue(card, now),
    lapsed: !is_new && isLapsed(card),
    hard: isHardCard(hardness),
    before_interval: prior.scheduled_days ?? 0,
    target_retention: targetOf(scheduler)
  }
}

export function priorOf(card: Card, now: Date): Review {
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

export function hardnessOf(card: Card): number {
  const lapses = card.review?.lapses ?? 0
  const reps = card.review?.reps ?? 0

  return cardHardness({ lapses, reps })
}

function targetOf(scheduler: FSRS): number {
  const target = scheduler.parameters.request_retention

  return Number.isFinite(target) ? target : FALLBACK_TARGET
}
