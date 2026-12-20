import { describe, test, expect } from 'vite-plus/test'
import { integer, sqliteTable } from 'drizzle-orm/sqlite-core'
import { cascadeWidener } from '@/sync/cascades'
import { namesOf } from '@tests/helpers/table-names.js'

const decks = sqliteTable('decks', { id: integer('id').primaryKey() })

const cards = sqliteTable('cards', {
  id: integer('id').primaryKey(),
  deck_id: integer('deck_id').references(() => decks.id, { onDelete: 'cascade' })
})

const reviews = sqliteTable('reviews', {
  card_id: integer('card_id').references(() => cards.id, { onDelete: 'cascade' })
})

const pins = sqliteTable('pins', {
  card_id: integer('card_id').references(() => cards.id, { onDelete: 'set null' })
})

const links = sqliteTable('links', {
  deck_id: integer('deck_id').references(() => decks.id)
})

const runs = sqliteTable('runs', { id: integer('id').primaryKey() })

const tables = [decks, cards, reviews, pins, links]

const widen = cascadeWidener(tables)

describe('cascadeWidener', () => {
  test('a removed parent widens to its cascade descendants, transitively', () => {
    const widened = widen({ changed: [], removed: [decks] })

    expect(namesOf(widened)).toEqual(['cards', 'decks', 'reviews'])
  })

  test('a changed parent does not widen', () => {
    const widened = widen({ changed: [decks], removed: [] })

    expect(namesOf(widened)).toEqual(['decks'])
  })

  test('a table reported more than once appears once', () => {
    const widened = widen({ changed: [cards, reviews], removed: [cards, decks] })

    expect(namesOf(widened)).toEqual(['cards', 'decks', 'reviews'])
  })

  test('a table outside the list widens to itself', () => {
    const widened = widen({ changed: [], removed: [runs] })

    expect(namesOf(widened)).toEqual(['runs'])
  })

  test('set null and no-action links do not widen', () => {
    const widened = widen({ changed: [], removed: [cards] })

    expect(namesOf(widened)).toEqual(['cards', 'reviews'])
  })

  test('a cascade link to a table outside the list throws when the widener is built', () => {
    expect(() => cascadeWidener([cards, reviews])).toThrow(
      'cards cascades from decks, which the engine was not given'
    )
  })
})
