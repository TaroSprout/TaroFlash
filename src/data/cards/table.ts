import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { decks } from '../decks'

const deck_id = text()
  .notNull()
  .references(() => decks.id, { onDelete: 'cascade' })

export const cards = sqliteTable(
  'cards',
  {
    id: text().primaryKey(),
    deck_id,
    member_id: text().notNull(),
    created_at: text().notNull(),
    updated_at: text(),
    front_text: text(),
    back_text: text(),
    note: text(),
    rank: text().notNull()
  },
  (table) => [
    index('cards_member').on(table.member_id),
    index('cards_deck_rank').on(table.deck_id, table.rank, table.id)
  ]
)
