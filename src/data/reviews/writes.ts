import { getTableColumns, gt, isNull, or, sql, type SQL } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import {
  changedWhen,
  defineWrite,
  insertUnderParent,
  joinChanges,
  newDeviceId,
  selectUnderParent,
  type OwnedParent,
  type WriteContext
} from '@/sync'
import { cards } from '../cards'
import { reviewLogs } from '../review-logs'
import { reviews } from './table'

const STATE_COLUMNS = [
  'due',
  'stability',
  'difficulty',
  'elapsed_days',
  'scheduled_days',
  'reps',
  'lapses',
  'state',
  'learning_steps'
] as const

const ENTRY_COLUMNS = [
  'rating',
  'state',
  'due',
  'stability',
  'difficulty',
  'scheduled_days',
  'think_ms',
  'answer_ms',
  'flip_backs',
  'help_used',
  'swipe_crossed_fail',
  'swipe_velocity',
  'swipe_straightness'
] as const

type ReviewState = Pick<typeof reviews.$inferInsert, (typeof STATE_COLUMNS)[number]>

type ReviewEntry = Pick<typeof reviewLogs.$inferInsert, (typeof ENTRY_COLUMNS)[number]>

export type RateCardArgs = {
  card_id: string
  log_id: string
  reviewed_at: string
  session_id: string | null
  card: ReviewState
  log: ReviewEntry
}

export type RateCardInput = {
  card_id: string
  reviewed_at: Date
  session_id: string | null
  card: Omit<ReviewState, 'due'> & { due: Date }
  log: Omit<ReviewEntry, 'due'> & { due: Date }
}

const CARD_PARENT: OwnedParent = { table: cards, key: 'card_id' }

function fromExcluded(keys: readonly string[]) {
  const columns = getTableColumns(reviews)
  const entries = keys.map((key) => {
    const name = sql.identifier(columns[key as keyof typeof columns].name)

    return [key, sql`excluded.${name}`]
  })

  return Object.fromEntries(entries) as Record<string, SQL>
}

function stateRow(args: RateCardArgs, member_id: string) {
  const { card_id, reviewed_at, card } = args
  const learning_steps = card.learning_steps ?? 0

  return {
    ...card,
    learning_steps,
    card_id,
    member_id,
    created_at: reviewed_at,
    last_review: reviewed_at
  }
}

function entryRow(args: RateCardArgs, member_id: string) {
  const { log_id, card_id, reviewed_at, session_id, log } = args

  return {
    ...log,
    id: log_id,
    card_id,
    member_id,
    session_id,
    created_at: reviewed_at,
    review: reviewed_at
  }
}

function upsertState(tx: Executor, args: RateCardArgs, member_id: string) {
  const row = stateRow(args, member_id)
  const guarded = selectUnderParent(tx, { table: reviews, row, parent: CARD_PARENT })
  const set = fromExcluded([...STATE_COLUMNS, 'last_review'])
  const no_review_yet = isNull(reviews.last_review)
  const later_review = gt(sql`excluded.last_review`, reviews.last_review)
  const newer = or(no_review_yet, later_review)

  return typedQueries(tx)
    .insert(reviews)
    .select(guarded)
    .onConflictDoUpdate({ target: reviews.card_id, set, setWhere: newer })
    .returning({ card_id: reviews.card_id })
    .catch(driverError)
}

function appendEntry(tx: Executor, args: RateCardArgs, member_id: string) {
  const row = entryRow(args, member_id)

  return insertUnderParent(tx, { table: reviewLogs, row, parent: CARD_PARENT })
}

function buildRating({ now }: WriteContext, rating: RateCardInput): RateCardArgs {
  const { card_id, session_id } = rating
  const minted_at = now.getTime()
  const log_id = newDeviceId(minted_at)
  const reviewed_at = rating.reviewed_at.toISOString()
  const card = { ...rating.card, due: rating.card.due.toISOString() }
  const log = { ...rating.log, due: rating.log.due.toISOString() }

  return { card_id, log_id, reviewed_at, session_id, card, log }
}

async function applyRating(tx: Executor, args: RateCardArgs, member_id: string) {
  const stored = await upsertState(tx, args, member_id)
  const logged = await appendEntry(tx, args, member_id)
  const state_changes = changedWhen(stored, reviews)
  const log_changes = changedWhen(logged, reviewLogs)

  return joinChanges(state_changes, log_changes)
}

export const rateCardWrite = defineWrite({
  name: 'rate_card',
  format: 1,
  build: buildRating,
  apply: applyRating
})
