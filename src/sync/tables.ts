import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

const position = integer('position').primaryKey({ autoIncrement: true })
const change_id = text('change_id').notNull().unique()
const member_id = text('member_id').notNull()
const write_name = text('write_name').notNull()
const format = integer('format').notNull()
const args = text('args', { mode: 'json' }).notNull()

export const unsentChanges = sqliteTable(
  'unsent_changes',
  { position, change_id, member_id, write_name, format, args },
  (table) => [index('unsent_changes_member').on(table.member_id, table.position)]
)
