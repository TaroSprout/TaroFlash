import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { MoonKey } from '@shared/moons'

export const runs = sqliteTable('runs', {
  member_id: text().primaryKey(),
  stage: integer().notNull().default(1),
  tier: integer().notNull().default(0),
  moons: text({ mode: 'json' }).$type<MoonKey[]>().notNull().default([]),
  updated_at: text().notNull()
})
