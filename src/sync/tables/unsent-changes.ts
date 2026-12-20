import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const unsentChanges = sqliteTable(
  'unsent_changes',
  {
    position: integer().primaryKey({ autoIncrement: true }),
    change_id: text().notNull().unique(),
    member_id: text().notNull(),
    write_name: text().notNull(),
    format: integer().notNull(),
    args: text({ mode: 'json' }).notNull(),
    sent: integer({ mode: 'boolean' }).notNull().default(false)
  },
  (table) => [index('unsent_changes_member').on(table.member_id, table.position)]
)
