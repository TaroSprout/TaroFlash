import type { SaveReviewVars } from '@/api/reviews'
import { isFiniteNumber, isPlainObject, isString } from '@shared/guards'
import type { ReviewLog } from 'ts-fsrs'

export type ReviewOp = { id: string } & SaveReviewVars

type Stored = Record<string, unknown>

const CARD_COUNTS = [
  'stability',
  'difficulty',
  'elapsed_days',
  'scheduled_days',
  'learning_steps',
  'reps',
  'lapses',
  'state'
] as const

const LOG_COUNTS = [
  'rating',
  'state',
  'stability',
  'difficulty',
  'elapsed_days',
  'last_elapsed_days',
  'scheduled_days',
  'learning_steps'
] as const

export function reviewOp(vars: SaveReviewVars): ReviewOp {
  const review = vars.log.review.toISOString()
  const id = `review:${JSON.stringify([vars.session_id, vars.card_id, review])}`

  return { id, ...vars }
}

export function parseOp(stored: unknown): ReviewOp | undefined {
  if (!isPlainObject(stored)) return undefined

  const { card_id, deck_id, session_id } = stored

  if (!isFiniteNumber(card_id) || !isFiniteNumber(deck_id) || !isString(session_id))
    return undefined

  const card = parseCard(stored.card)
  const log = parseLog(stored.log)

  if (!card || !log) return undefined

  return reviewOp({ card_id, deck_id, session_id, card, log })
}

function parseCard(stored: unknown): Review | undefined {
  if (!isPlainObject(stored) || !hasCounts(stored, CARD_COUNTS)) return undefined

  const due = reviveDate(stored.due)
  const last_review = reviveOptionalDate(stored.last_review)

  if (!due || last_review === false) return undefined

  return {
    due,
    stability: stored.stability,
    difficulty: stored.difficulty,
    elapsed_days: stored.elapsed_days,
    scheduled_days: stored.scheduled_days,
    learning_steps: stored.learning_steps,
    reps: stored.reps,
    lapses: stored.lapses,
    state: stored.state,
    last_review
  }
}

function parseLog(stored: unknown): ReviewLog | undefined {
  if (!isPlainObject(stored) || !hasCounts(stored, LOG_COUNTS)) return undefined

  const due = reviveDate(stored.due)
  const review = reviveDate(stored.review)

  if (!due || !review) return undefined

  return {
    rating: stored.rating,
    state: stored.state,
    due,
    stability: stored.stability,
    difficulty: stored.difficulty,
    elapsed_days: stored.elapsed_days,
    last_elapsed_days: stored.last_elapsed_days,
    scheduled_days: stored.scheduled_days,
    learning_steps: stored.learning_steps,
    review
  }
}

function hasCounts<Key extends string>(
  stored: Stored,
  keys: readonly Key[]
): stored is Stored & Record<Key, number> {
  return keys.every((key) => isFiniteNumber(stored[key]))
}

function reviveDate(stored: unknown): Date | undefined {
  if (!isString(stored) && !isFiniteNumber(stored)) return undefined

  const date = new Date(stored)
  const time = date.getTime()

  return Number.isNaN(time) ? undefined : date
}

function reviveOptionalDate(stored: unknown): Date | null | undefined | false {
  if (stored === undefined || stored === null) return stored

  return reviveDate(stored) ?? false
}
