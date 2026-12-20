import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { eq, gt, sql } from 'drizzle-orm'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { driverError, recordedQueries, typedQueries } from '@/platform/database/typed'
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

describe('a recorded handle', () => {
  function recording(executor = db) {
    const writes = []
    const typed = recordedQueries(executor, (write) => writes.push(write))
    return { typed, writes }
  }

  async function seedDecks(...titles) {
    const rows = titles.map((title, index) => ({ id: index + 1, title }))
    await typedQueries(db).insert(decks).values(rows)
  }

  test('reports the table and row count of an insert, an update and a delete', async () => {
    await seedDecks('Spanish', 'French')
    const { typed, writes } = recording()

    await typed.insert(cards).values({ id: 1, deck_id: 1, front: 'hola' })
    await typed.update(decks).set({ title: 'Renamed' })
    await typed.delete(decks).where(eq(decks.id, 2))

    expect(writes).toEqual([
      { verb: 'insert', table: 'cards', touched: 1 },
      { verb: 'update', table: 'decks', touched: 2 },
      { verb: 'delete', table: 'decks', touched: 1 }
    ])
  })

  test('counts the returned rows of a statement with returning', async () => {
    await seedDecks('Spanish', 'French')
    const { typed, writes } = recording()

    const updated = await typed.update(decks).set({ title: 'Renamed' }).returning({ id: decks.id })
    const deleted = await typed
      .delete(decks)
      .where(eq(decks.id, 1))
      .returning({ id: decks.id })
      .get()

    expect(updated).toHaveLength(2)
    expect(deleted).toEqual({ id: 1 })
    expect(writes).toEqual([
      { verb: 'update', table: 'decks', touched: 2 },
      { verb: 'delete', table: 'decks', touched: 1 }
    ])
  })

  test('a statement that matches no row reports zero', async () => {
    const { typed, writes } = recording()

    await typed.update(decks).set({ title: 'Renamed' }).where(eq(decks.id, 9))
    await typed.insert(decks).values({ id: 1, title: 'Spanish' })
    await typed.insert(decks).values({ id: 1, title: 'again' }).onConflictDoNothing()

    expect(writes.map((write) => write.touched)).toEqual([0, 1, 0])
  })

  test('an upsert from a select reports its target, and zero when the update is skipped', async () => {
    await seedDecks('Spanish')
    const { typed, writes } = recording()
    const from_deck = typed
      .select({ id: decks.id, deck_id: decks.id, front: decks.title })
      .from(decks)
      .where(eq(decks.id, 1))
    const upsert = (front_after) =>
      typed
        .insert(cards)
        .select(from_deck)
        .onConflictDoUpdate({
          target: cards.id,
          set: { front: sql`excluded.front` },
          setWhere: gt(sql`excluded.front`, front_after)
        })

    await upsert('')
    await upsert('')
    await upsert('zzz')

    expect(writes).toEqual([
      { verb: 'insert', table: 'cards', touched: 1 },
      { verb: 'insert', table: 'cards', touched: 1 },
      { verb: 'insert', table: 'cards', touched: 0 }
    ])
  })

  test('an update reading another table in its set reports only its target', async () => {
    await seedDecks('Spanish')
    await typedQueries(db).insert(cards).values({ id: 1, deck_id: 1, front: 'hola' })
    const { typed, writes } = recording()
    const deck_title = sql`(select ${decks.title} from ${decks} where ${decks.id} = ${cards.deck_id})`

    await typed.update(cards).set({ front: deck_title })

    expect(writes).toEqual([{ verb: 'update', table: 'cards', touched: 1 }])
  })

  test('a select is not observed', async () => {
    await seedDecks('Spanish')
    const { typed, writes } = recording()

    expect(await typed.select().from(decks)).toEqual([{ id: 1, title: 'Spanish' }])
    expect(writes).toEqual([])
  })

  test('a mutation it cannot attribute to a table is refused before it runs', async () => {
    await seedDecks('Spanish')
    const { typed, writes } = recording()

    const result = typed.run(sql`with gone as (select 1) delete from decks`).catch(driverError)

    await expect(result).rejects.toThrow(/recorded queries refused a statement/)
    expect(await typedQueries(db).select().from(decks)).toHaveLength(1)
    expect(writes).toEqual([])
  })

  test('a write followed by a second statement is refused before either runs', async () => {
    await seedDecks('Spanish')
    await typedQueries(db).insert(cards).values({ id: 1, deck_id: 1, front: 'hola' })
    const { typed, writes } = recording()

    const result = typed.run(sql`delete from cards; delete from decks`).catch(driverError)

    await expect(result).rejects.toThrow(/recorded queries refused a statement/)
    expect(await typedQueries(db).select().from(decks)).toHaveLength(1)
    expect(await typedQueries(db).select().from(cards)).toHaveLength(1)
    expect(writes).toEqual([])
  })

  test('inside a transaction it counts the statement just run', async () => {
    const writes = await db.transaction(async (tx) => {
      const { typed, writes } = recording(tx)
      await typed.insert(decks).values([
        { id: 1, title: 'Spanish' },
        { id: 2, title: 'French' }
      ])
      await typed.delete(decks).where(eq(decks.id, 1))
      return writes
    })

    expect(writes.map((write) => write.touched)).toEqual([2, 1])
  })
})
