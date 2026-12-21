import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { eq, getTableName } from 'drizzle-orm'
import { integer, sqliteTable } from 'drizzle-orm/sqlite-core'
import { driverError } from '@/platform/database'
import { createChangeTransactions } from '@/sync/change-transaction'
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

const runs = sqliteTable('runs', { id: integer('id').primaryKey() })

const tables = [decks, cards, reviews, pins, links]

let dir
let path
let db
let transactions
let heard

function changed(table) {
  return { verb: 'update', table: getTableName(table), touched: 1 }
}

function removed(table) {
  return { verb: 'delete', table: getTableName(table), touched: 1 }
}

function changeNoting(...writes) {
  return transactions.change(async (tx) => writes.forEach((write) => tx.note(write)))
}

async function addDeck({ queries }, id = 1) {
  await queries.insert(decks).values({ id }).catch(driverError)
}

async function hearNextChange() {
  await changeNoting(changed(links))
  await vi.waitFor(() => expect(heard).toContainEqual(['links']))
}

function storedDecks() {
  return db.query('select id from decks order by id')
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'change-transaction-'))
  path = join(dir, 'device.db')
  db = openNodeDatabase(path)
  await db.exec('create table decks (id integer primary key)')
  await db.exec('create table cards (id integer primary key, deck_id integer)')
  transactions = createChangeTransactions(db, tables)
  heard = heardTables(transactions)
})

afterEach(async () => {
  await db.close()
  rmSync(dir, { recursive: true, force: true })
})

describe('the tables a change announces', () => {
  test('a removed parent widens to its cascade descendants, transitively', async () => {
    await changeNoting(removed(decks))

    expect(heard).toEqual([['cards', 'decks', 'reviews']])
  })

  test('a changed parent does not widen', async () => {
    await changeNoting(changed(decks))

    expect(heard).toEqual([['decks']])
  })

  test('a table reported more than once appears once', async () => {
    await changeNoting(changed(cards), changed(reviews), removed(cards), removed(decks))

    expect(heard).toEqual([['cards', 'decks', 'reviews']])
  })

  test('set null and no-action links do not widen', async () => {
    await changeNoting(removed(cards))
    await changeNoting(removed(decks))

    expect(heard).toEqual([
      ['cards', 'reviews'],
      ['cards', 'decks', 'reviews']
    ])
  })

  test('a cascade link to a table outside the list throws when the transactions are built', () => {
    expect(() => createChangeTransactions(db, [cards, reviews])).toThrow(
      'cards cascades from decks, which the engine was not given'
    )
  })

  test('several writes in one change are announced once, together', async () => {
    await transactions.change(async (tx) => {
      await addDeck(tx, 1)
      await addDeck(tx, 2)
      await tx.queries.insert(cards).values({ id: 1, deck_id: 1 }).catch(driverError)
    })

    expect(heard).toEqual([['cards', 'decks']])
  })

  test('a write that touches no row announces nothing', async () => {
    await transactions.change(async ({ queries }) => {
      await queries.update(decks).set({ id: 2 }).where(eq(decks.id, 99)).catch(driverError)
      await queries.delete(decks).catch(driverError)
    })
    await flushPromises()

    expect(heard).toEqual([])
  })

  test('a raw write lands and announces nothing', async () => {
    await transactions.change(({ raw }) => raw.exec('insert into decks (id) values (1)'))
    await flushPromises()

    expect(await storedDecks()).toEqual([{ id: 1 }])
    expect(heard).toEqual([])
  })
})

describe('the outcome of a change', () => {
  test('resolves to what its work returned', async () => {
    const result = { made: 1 }

    await expect(transactions.change(async () => result)).resolves.toBe(result)
  })

  test('is announced only once another connection can see its rows', async () => {
    const other = nodeConnection(path)
    const seen = []
    transactions.on(() => seen.push(other.all('select id from decks', [])))

    await transactions.change((tx) => addDeck(tx))

    expect(await Promise.all(seen)).toEqual([[{ id: 1 }]])
    await other.close()
  })

  test('failed work rolls back, rejects with its own error and announces nothing', async () => {
    const work_error = new Error('work failed')
    const failing = transactions.change(async (tx) => {
      await addDeck(tx)
      throw work_error
    })

    await expect(failing).rejects.toBe(work_error)

    expect(await storedDecks()).toEqual([])

    await hearNextChange()
    expect(heard).toEqual([['links']])
  })

  test('a write to a table outside the list rolls back, rejects and announces nothing', async () => {
    const stray = transactions.change(async (tx) => {
      await addDeck(tx)
      tx.note(changed(runs))
    })

    await expect(stray).rejects.toThrow('a write touched runs, which the engine was not given')

    expect(await storedDecks()).toEqual([])

    await hearNextChange()
    expect(heard).toEqual([['links']])
  })
})

describe('listening', () => {
  test('an unsubscribed listener hears nothing more', async () => {
    const names = []
    const unsubscribe = transactions.on((touched) => names.push(touched.map(getTableName)))
    await changeNoting(changed(decks))

    unsubscribe()
    await changeNoting(changed(cards))
    await flushPromises()

    expect(names).toEqual([['decks']])
    expect(heard).toEqual([['decks'], ['cards']])
  })

  test('a throwing listener neither fails the change nor silences later listeners', async () => {
    transactions.on(() => {
      throw new Error('listener failed')
    })
    const later = heardTables(transactions)

    await expect(transactions.change((tx) => addDeck(tx))).resolves.toBeUndefined()

    expect(later).toEqual([['decks']])
  })
})
