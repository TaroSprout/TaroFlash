import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { cards } from '../cards'

const card_id = text()
  .notNull()
  .references(() => cards.id, { onDelete: 'cascade' })

export const reviewLogs = sqliteTable(
  'review_logs',
  {
    id: text().primaryKey(),
    card_id,
    member_id: text().notNull(),
    created_at: text().notNull(),
    rating: integer().notNull(),
    state: integer().notNull(),
    due: text().notNull(),
    review: text().notNull(),
    stability: real(),
    difficulty: real(),
    swipe_straightness: real(),
    swipe_velocity: real(),
    scheduled_days: integer(),
    answer_ms: integer(),
    flip_backs: integer(),
    think_ms: integer(),
    help_used: integer({ mode: 'boolean' }),
    swipe_crossed_fail: integer({ mode: 'boolean' }),
    session_id: text()
  },
  (table) => [
    uniqueIndex('review_logs_member_card_review').on(table.member_id, table.card_id, table.review),
    index('review_logs_member_review').on(table.member_id, table.review),
    index('review_logs_card').on(table.card_id),
    index('review_logs_session').on(table.session_id)
  ]
)
