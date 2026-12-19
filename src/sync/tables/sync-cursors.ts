import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const syncCursors = sqliteTable('sync_cursors', {
  member_id: text().primaryKey(),
  last_seq: integer().notNull()
})
