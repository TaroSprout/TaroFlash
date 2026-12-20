import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const notes = sqliteTable('notes', {
  id: integer('id').primaryKey(),
  body: text('body')
})

export const tags = sqliteTable('tags', {
  note_id: integer('note_id').references(() => notes.id, { onDelete: 'cascade' }),
  label: text('label')
})

export const noteTables = [notes, tags]

export function changed(...tables) {
  return { changed: tables, removed: [] }
}

export function removed(...tables) {
  return { changed: [], removed: tables }
}
