import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { eq, getTableName } from 'drizzle-orm'
import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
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

const pairs = sqliteTable('pairs', { a: text('a'), b: text('b'), v: text('v') }, (table) => [
  primaryKey({ columns: [table.a, table.b] })
])

const pendingChanges = sqliteTable('pending_changes', { change_id: text('change_id') })

const tables = [decks, cards, reviews, pins, links, pairs]

const SCHEMA = [
  'PRAGMA foreign_keys = ON',
  'create table unsent_undo (position integer primary key autoincrement, change_id text, table_name text, op text, key text, row text)',
  'create table pending_changes (change_id text)',
  'create table decks (id integer primary key)',
  'create table cards (id integer primary key, deck_id integer references decks(id) on delete cascade)',
  'create table reviews (card_id integer references cards(id) on delete cascade)',
  'create table pins (card_id integer references cards(id) on delete set null)',
  'create table links (deck_id integer references decks(id))',
  'create table pairs (a text, b text, v text, primary key (a, b))'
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

function journal(change_id, work) {
  return capture.change((tx) => capture.journaled(tx, change_id, () => work(typedQueries(tx))))
}

async function rewind(...change_ids) {
  for (const change_id of change_ids) {
    await db.exec('insert into pending_changes (change_id) values (?)', [change_id])
  }

  await capture.change((tx) => {
    const pending = typedQueries(tx).select().from(pendingChanges)
    return capture.rewind(tx, pending)
  })
}

function journalIds() {
  return db.query('select change_id from unsent_undo order by position')
}

function storedPairs() {
  return db.query('select a, b, v from pairs order by a, b')
}

async function seedPairs() {
  await db.exec("insert into pairs (a, b, v) values ('a', 'b', 'x'), ('c', 'd', 'z')")
}

async function rowsOf(...names) {
  const rows = {}
  for (const name of names)
    rows[name] = await db.query(`select rowid, * from ${name} order by rowid`)
  return rows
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

describe('the undo journal', () => {
  test.each([
    ['insert', (queries) => queries.insert(pairs).values({ a: 'e', b: 'f', v: 'w' })],
    ['update', (queries) => queries.update(pairs).set({ v: 'y' }).where(eq(pairs.a, 'a'))],
    ['delete', (queries) => queries.delete(pairs).where(eq(pairs.a, 'c'))]
  ])('a rewound %s on a composite-key table restores the rows as they were', async (_, write) => {
    await seedPairs()
    const before = await storedPairs()

    await journal('c1', (queries) => write(queries).catch(driverError))
    expect(await storedPairs()).not.toEqual(before)

    await rewind('c1')

    expect(await storedPairs()).toEqual(before)
  })

  test('a row updated twice in one change rewinds to its first image', async () => {
    await seedPairs()

    await journal('c1', async (queries) => {
      await queries.update(pairs).set({ v: 'y' }).where(eq(pairs.a, 'a')).catch(driverError)
      await queries.update(pairs).set({ v: 'q' }).where(eq(pairs.a, 'a')).catch(driverError)
    })
    await rewind('c1')

    expect(await storedPairs()).toEqual([
      { a: 'a', b: 'b', v: 'x' },
      { a: 'c', b: 'd', v: 'z' }
    ])
  })

  test('a keyless table restores inserts, updates and deletes by rowid', async () => {
    await db.exec('insert into decks (id) values (1), (2)')
    await db.exec('insert into links (deck_id) values (1), (2)')
    const before = await rowsOf('links')

    await journal('c1', async (queries) => {
      await queries.insert(links).values({ deck_id: 1 }).catch(driverError)
      await queries.update(links).set({ deck_id: 1 }).where(eq(links.deck_id, 2)).catch(driverError)
      await queries.delete(links).where(eq(links.deck_id, 1)).catch(driverError)
    })
    await rewind('c1')

    expect(await rowsOf('links')).toEqual(before)
  })

  test('a deleted parent rewinds with its cascade children and set null links', async () => {
    await seedDeckWithCard()
    await db.exec('insert into reviews (card_id) values (1)')
    await db.exec('insert into pins (card_id) values (1)')
    const before = await rowsOf('decks', 'cards', 'reviews', 'pins')

    await journal('c1', (queries) => removeDeck(queries))
    await rewind('c1')

    expect(await rowsOf('decks', 'cards', 'reviews', 'pins')).toEqual(before)
    expect(await db.query('select card_id from pins')).toEqual([{ card_id: 1 }])
  })

  test('a change made outside a journaled run records nothing', async () => {
    await change((queries) => addDeck(queries))

    expect(await journalIds()).toEqual([])
  })

  test('rewinds and clears only the pending changes it is given', async () => {
    await journal('c1', (queries) => addDeck(queries, 1))
    await journal('c2', (queries) => addDeck(queries, 2))

    await rewind('c1')

    expect(await storedDecks()).toEqual([{ id: 2 }])
    expect(await journalIds()).toEqual([{ change_id: 'c2' }])
  })

  test('a pending change with no journal rewinds as nothing', async () => {
    await db.exec('insert into decks (id) values (1)')

    await rewind('c1')

    expect(await storedDecks()).toEqual([{ id: 1 }])
    expect(await journalIds()).toEqual([])
  })
})
