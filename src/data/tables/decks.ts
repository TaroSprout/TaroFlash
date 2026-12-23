import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

const defaultCover: DeckCover = {
  palette: 'blue',
  pattern: 'diagonal-stripes',
  icon: 'symbol-spades'
}
const cover_config = text({ mode: 'json' }).$type<DeckCover>().default(defaultCover)

export const decks = sqliteTable(
  'decks',
  {
    id: text().primaryKey(),
    member_id: text().notNull(),
    created_at: text().notNull(),
    updated_at: text(),
    title: text(),
    description: text(),
    has_image: integer({ mode: 'boolean' }).default(false),
    tags: text({ mode: 'json' }).$type<string[]>(),
    study_config: text({ mode: 'json' }).$type<DeckConfig>(),
    cover_config,
    card_attributes: text({ mode: 'json' }).$type<DeckCardAttributes>(),
    rank: text().notNull()
  },
  (table) => [index('decks_member').on(table.member_id)]
)
