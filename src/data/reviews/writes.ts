import { and, eq, getTableColumns, gt, isNull, or, sql, type SQL } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { defineWrite, newChangeId, newDeviceId, type Change } from '@/sync'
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

type RowFields = Record<string, unknown>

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

function ownCard(args: RateCardArgs, member_id: string) {
  const same_card = eq(cards.id, args.card_id)
  const same_member = eq(cards.member_id, member_id)

  return and(same_card, same_member)
}

function asSelection(table: SQLiteTable, row: RowFields) {
  const columns = getTableColumns(table)
  const entries = Object.entries(columns)

  const selected = entries.map(([key, column]) => {
    const value = row[key] ?? column.default ?? null

    return [key, sql`${sql.param(value, column)}`]
  })

  return Object.fromEntries(selected) as Record<string, SQL>
}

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
  const queries = typedQueries(tx)
  const row = stateRow(args, member_id)
  const selection = asSelection(reviews, row)
  const own_card = ownCard(args, member_id)
  const set = fromExcluded([...STATE_COLUMNS, 'last_review'])
  const no_review_yet = isNull(reviews.last_review)
  const later_review = gt(sql`excluded.last_review`, reviews.last_review)
  const newer = or(no_review_yet, later_review)

  const guarded = queries.select(selection).from(cards).where(own_card)
  const guarded_sql = guarded.getSQL()

  return queries
    .insert(reviews)
    .select(guarded_sql)
    .onConflictDoUpdate({ target: reviews.card_id, set, setWhere: newer })
    .returning({ card_id: reviews.card_id })
    .catch(driverError)
}

function appendEntry(tx: Executor, args: RateCardArgs, member_id: string) {
  const queries = typedQueries(tx)
  const row = entryRow(args, member_id)
  const selection = asSelection(reviewLogs, row)
  const own_card = ownCard(args, member_id)

  const guarded = queries.select(selection).from(cards).where(own_card)
  const guarded_sql = guarded.getSQL()

  return queries
    .insert(reviewLogs)
    .select(guarded_sql)
    .onConflictDoNothing()
    .returning({ id: reviewLogs.id })
    .catch(driverError)
}

export const rateCard = defineWrite<RateCardArgs>('rate_card', 1, async (tx, args, member_id) => {
  const stored = await upsertState(tx, args, member_id)
  const logged = await appendEntry(tx, args, member_id)
  const state_tables = stored.length > 0 ? ['reviews'] : []
  const log_tables = logged.length > 0 ? ['review_logs'] : []

  return [...state_tables, ...log_tables]
})

export function rateCardChange(member_id: string, rating: RateCardInput): Change<RateCardArgs> {
  const { card_id, session_id } = rating
  const minted_at = Date.now()
  const log_id = newDeviceId(minted_at)
  const reviewed_at = rating.reviewed_at.toISOString()
  const card = { ...rating.card, due: rating.card.due.toISOString() }
  const log = { ...rating.log, due: rating.log.due.toISOString() }
  const args = { card_id, log_id, reviewed_at, session_id, card, log }

  return { change_id: newChangeId(), member_id, args }
}
