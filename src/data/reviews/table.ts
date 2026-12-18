import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { cards } from '../cards'

const card_id = text()
  .primaryKey()
  .references(() => cards.id, { onDelete: 'cascade' })

export const reviews = sqliteTable(
  'reviews',
  {
    card_id,
    member_id: text().notNull(),
    created_at: text().notNull(),
    due: text(),
    last_review: text(),
    difficulty: real(),
    stability: real(),
    elapsed_days: integer(),
    lapses: integer(),
    learning_steps: integer(),
    reps: integer(),
    scheduled_days: integer(),
    state: integer().notNull().default(2)
  },
  (table) => [index('reviews_member_due').on(table.member_id, table.due)]
)
