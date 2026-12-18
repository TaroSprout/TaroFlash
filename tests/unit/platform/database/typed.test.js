import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { eq } from 'drizzle-orm'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { driverError, typedQueries } from '@/platform/database/typed'
import { openNodeDatabase } from '@tests/helpers/node-database.js'

const decks = sqliteTable('decks', {
  id: integer('id').primaryKey(),
  title: text('title').notNull()
})

const cards = sqliteTable('cards', {
  id: integer('id').primaryKey(),
  deck_id: integer('deck_id').notNull(),
  front: text('front').notNull()
})

let db

beforeEach(async () => {
  db = openNodeDatabase()
  await db.exec('create table decks (id integer primary key, title text not null)')
  await db.exec(
    'create table cards (id integer primary key, deck_id integer not null, front text not null)'
  )
})

afterEach(async () => {
  await db.close()
})

describe('outside a transaction', () => {
  test('an insert reads back through select', async () => {
    const typed = typedQueries(db)

    await typed.insert(decks).values({ id: 1, title: 'Spanish' })

    expect(await typed.select().from(decks)).toEqual([{ id: 1, title: 'Spanish' }])
  })

  test('get returns one row, or undefined when none match', async () => {
    const typed = typedQueries(db)
    await typed.insert(decks).values([
      { id: 1, title: 'Spanish' },
      { id: 2, title: 'French' }
    ])

    const found = await typed.select().from(decks).where(eq(decks.id, 2)).get()
    const missing = await typed.select().from(decks).where(eq(decks.id, 3)).get()

    expect(found).toEqual({ id: 2, title: 'French' })
    expect(missing).toBeUndefined()
  })

  test('a join selecting two id columns keeps both', async () => {
    const typed = typedQueries(db)
    await typed.insert(decks).values({ id: 7, title: 'Spanish' })
    await typed.insert(cards).values({ id: 3, deck_id: 7, front: 'hola' })

    const rows = await typed
      .select({ card_id: cards.id, deck_id: decks.id, front: cards.front })
      .from(cards)
      .innerJoin(decks, eq(cards.deck_id, decks.id))

    expect(rows).toEqual([{ card_id: 3, deck_id: 7, front: 'hola' }])
  })
})

describe('errors', () => {
  test('a failing query rejects with the driver error once unwrapped', async () => {
    const typed = typedQueries(db)
    await typed.insert(decks).values({ id: 1, title: 'Spanish' })

    const result = typed.insert(decks).values({ id: 1, title: 'again' }).catch(driverError)

    await expect(result).rejects.toThrow(/^UNIQUE constraint failed: decks.id$/)
  })
})

describe('inside a transaction', () => {
  test('an insert reads back before and after commit', async () => {
    const seen = await db.transaction(async (tx) => {
      const typed = typedQueries(tx)
      await typed.insert(decks).values({ id: 1, title: 'Spanish' })
      return typed.select().from(decks)
    })

    expect(seen).toEqual([{ id: 1, title: 'Spanish' }])
    expect(await typedQueries(db).select().from(decks)).toEqual([{ id: 1, title: 'Spanish' }])
  })

  test('a rolled-back insert leaves nothing', async () => {
    const result = db.transaction(async (tx) => {
      await typedQueries(tx).insert(decks).values({ id: 1, title: 'Spanish' })
      throw new Error('stop')
    })

    await expect(result).rejects.toThrow('stop')
    expect(await typedQueries(db).select().from(decks)).toEqual([])
  })
})
