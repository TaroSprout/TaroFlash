import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { unsentChanges } from './unsent-changes'

const change_id = text()
  .notNull()
  .references(() => unsentChanges.change_id, { onDelete: 'cascade' })

export const unsentUndo = sqliteTable(
  'unsent_undo',
  {
    position: integer().primaryKey({ autoIncrement: true }),
    change_id,
    table_name: text().notNull(),
    op: text().notNull(),
    key: text({ mode: 'json' }).notNull(),
    row: text({ mode: 'json' })
  },
  (table) => [index('unsent_undo_change').on(table.change_id)]
)
