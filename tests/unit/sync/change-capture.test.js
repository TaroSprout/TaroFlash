import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { eq, getTableName } from 'drizzle-orm'
import { integer, sqliteTable } from 'drizzle-orm/sqlite-core'
import { driverError, typedQueries } from '@/platform/database'
import { installChangeCapture } from '@/sync/change-capture'
import { nodeConnection, openNodeDatabase } from '@tests/helpers/node-database.js'
import { heardTables } from '@tests/helpers/table-names.js'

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

const tables = [decks, cards, reviews, pins, links]

const SCHEMA = [
  'PRAGMA foreign_keys = ON',
  'create table unsent_undo (change_id text, table_name text, op text, key text, row text)',
  'create table decks (id integer primary key)',
  'create table cards (id integer primary key, deck_id integer references decks(id) on delete cascade)',
  'create table reviews (card_id integer references cards(id) on delete cascade)',
  'create table pins (card_id integer references cards(id) on delete set null)',
  'create table links (deck_id integer references decks(id))'
]

let dir
let path
let db
let capture
let heard

function change(work) {
  return capture.change((tx) => work(typedQueries(tx)))
}

async function addDeck(queries, id = 1) {
  await queries.insert(decks).values({ id }).catch(driverError)
}

function removeDeck(queries, id = 1) {
  return queries.delete(decks).where(eq(decks.id, id)).catch(driverError)
}

async function seedDeckWithCard() {
  await db.exec('insert into decks (id) values (1)')
  await db.exec('insert into cards (id, deck_id) values (1, 1)')
}

async function hearNextChange() {
  await change((queries) => queries.insert(links).values({ deck_id: null }).catch(driverError))
  await vi.waitFor(() => expect(heard).toContainEqual(['links']))
}

function storedDecks() {
  return db.query('select id from decks order by id')
}

function touchedRows() {
  return db.query('select name from temp.touched_tables')
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'change-capture-'))
  path = join(dir, 'device.db')
  db = openNodeDatabase(path)
  for (const statement of SCHEMA) await db.exec(statement)
  capture = await installChangeCapture(db, tables)
  heard = heardTables(capture)
})

afterEach(async () => {
  await db.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('the tables a change announces', () => {
  test('a removed parent with children announces the parent and its cascade descendants', async () => {
    await seedDeckWithCard()
    await db.exec('insert into reviews (card_id) values (1)')

    await change((queries) => removeDeck(queries))

    expect(heard).toEqual([['cards', 'decks', 'reviews']])
  })

  test('a removed parent with no children announces the parent only', async () => {
    await db.exec('insert into decks (id) values (1)')

    await change((queries) => removeDeck(queries))

    expect(heard).toEqual([['decks']])
  })

  test('a set null link announces the parent and the table whose rows it updated', async () => {
    await seedDeckWithCard()
    await db.exec('insert into pins (card_id) values (1)')

    await change((queries) => queries.delete(cards).where(eq(cards.id, 1)).catch(driverError))

    expect(heard).toEqual([['cards', 'pins']])
    expect(await db.query('select card_id from pins')).toEqual([{ card_id: null }])
  })

  test('a no-action link refuses the delete and announces nothing', async () => {
    await db.exec('insert into decks (id) values (1)')
    await db.exec('insert into links (deck_id) values (1)')

    await expect(change((queries) => removeDeck(queries))).rejects.toThrow(/FOREIGN KEY/)
    await flushPromises()

    expect(await storedDecks()).toEqual([{ id: 1 }])
    expect(heard).toEqual([])
  })

  test('several writes in one change are announced once, together', async () => {
    await change(async (queries) => {
      await addDeck(queries, 1)
      await addDeck(queries, 2)
      await queries.insert(cards).values({ id: 1, deck_id: 1 }).catch(driverError)
    })

    expect(heard).toEqual([['cards', 'decks']])
  })

  test('a write that touches no row announces nothing', async () => {
    await change(async (queries) => {
      await queries.update(decks).set({ id: 2 }).where(eq(decks.id, 99)).catch(driverError)
      await queries.delete(decks).catch(driverError)
    })
    await flushPromises()

    expect(heard).toEqual([])
  })
})

describe('the outcome of a change', () => {
  test('resolves to what its work returned', async () => {
    const result = { made: 1 }

    await expect(capture.change(async () => result)).resolves.toBe(result)
  })

  test('is announced only once another connection can see its rows', async () => {
    const other = nodeConnection(path)
    const seen = []
    capture.on(() => seen.push(other.all('select id from decks', [])))

    await change((queries) => addDeck(queries))

    expect(await Promise.all(seen)).toEqual([[{ id: 1 }]])
    await other.close()
  })

  test('failed work rolls back, rejects with its own error and announces nothing', async () => {
    const work_error = new Error('work failed')
    const failing = change(async (queries) => {
      await addDeck(queries)
      throw work_error
    })

    await expect(failing).rejects.toBe(work_error)

    expect(await storedDecks()).toEqual([])
    expect(await touchedRows()).toEqual([])

    await hearNextChange()
    expect(heard).toEqual([['links']])
  })
})

describe('listening', () => {
  test('an unsubscribed listener hears nothing more', async () => {
    const names = []
    const unsubscribe = capture.on((touched) => names.push(touched.map(getTableName)))
    await change((queries) => addDeck(queries))

    unsubscribe()
    await change((queries) =>
      queries.insert(cards).values({ id: 1, deck_id: 1 }).catch(driverError)
    )
    await flushPromises()

    expect(names).toEqual([['decks']])
    expect(heard).toEqual([['decks'], ['cards']])
  })

  test('a throwing listener neither fails the change nor silences later listeners', async () => {
    capture.on(() => {
      throw new Error('listener failed')
    })
    const later = heardTables(capture)

    await expect(change((queries) => addDeck(queries))).resolves.toBeUndefined()

    expect(later).toEqual([['decks']])
  })
})

describe('the table shapes an install reads', () => {
  test('lists each table with its primary key, falling back to rowid for a keyless table', () => {
    const keys = capture.shapes.map(({ name, key }) => [name, key])

    expect(keys).toEqual([
      ['decks', ['id']],
      ['cards', ['id']],
      ['reviews', ['rowid']],
      ['pins', ['rowid']],
      ['links', ['rowid']]
    ])
  })
})
