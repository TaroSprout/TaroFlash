import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const studySessions = sqliteTable(
  'study_sessions',
  {
    id: text().primaryKey(),
    member_id: text().notNull(),
    created_at: text().notNull(),
    closed_at: text(),
    round_target: real(),
    round_score: real(),
    round_cleared: integer({ mode: 'boolean' }),
    round_stage: integer(),
    round_recorded_at: text(),
    chosen_moon: text()
  },
  (table) => [index('study_sessions_member').on(table.member_id)]
)
