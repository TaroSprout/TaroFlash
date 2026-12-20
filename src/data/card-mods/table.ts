import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { cards } from '../cards'

const card_id = text()
  .notNull()
  .references(() => cards.id, { onDelete: 'cascade' })

export const cardMods = sqliteTable(
  'card_mods',
  {
    id: text().primaryKey(),
    card_id,
    member_id: text().notNull(),
    created_at: text().notNull(),
    key: text().notNull(),
    temporary: integer({ mode: 'boolean' }).notNull()
  },
  (table) => [
    uniqueIndex('card_mods_card_key').on(table.card_id, table.key),
    index('card_mods_member').on(table.member_id)
  ]
)
