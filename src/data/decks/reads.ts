import { and, asc, count, eq, getTableColumns, sql, type SQL } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { defineRead } from '@/sync'
import { cards, decks } from '../tables'

type NullableKey<Row> = {
  [K in keyof Row]: null extends Row[K] ? K : never
}[keyof Row]

type WithoutNulls<Row> = Omit<Row, NullableKey<Row>> & {
  [K in NullableKey<Row>]?: NonNullable<Row[K]>
}

type CountedDeck = Awaited<ReturnType<typeof countedDecks>>[number]

function withoutNulls<Row extends object>(row: Row) {
  const entries = Object.entries(row).filter(([, value]) => value !== null)

  return Object.fromEntries(entries) as WithoutNulls<Row>
}

function toDeck(row: CountedDeck): Deck {
  return withoutNulls(row)
}

function countedDecks(db: Executor, where: SQL | undefined) {
  const in_deck = eq(cards.deck_id, decks.id)
  const same_member = eq(cards.member_id, decks.member_id)
  const own_card = sql`case when ${same_member} then ${cards.id} end`
  const deck_columns = getTableColumns(decks)
  const card_count = count(own_card)
  const by_rank = asc(decks.rank)
  const by_id = asc(decks.id)

  return typedQueries(db)
    .select({ ...deck_columns, card_count })
    .from(decks)
    .leftJoin(cards, in_deck)
    .where(where)
    .groupBy(decks.id)
    .orderBy(by_rank, by_id)
    .catch(driverError)
}

export const deckList = defineRead({
  tables: [decks, cards],
  run: async (db, member_id) => {
    const belongs_to_member = eq(decks.member_id, member_id)

    const rows = await countedDecks(db, belongs_to_member)

    return rows.map(toDeck)
  }
})

export const deckById = defineRead({
  tables: [decks, cards],
  run: async (db, member_id, id: string) => {
    const belongs_to_member = eq(decks.member_id, member_id)
    const named = eq(decks.id, id)
    const where = and(belongs_to_member, named)

    const [row] = await countedDecks(db, where)

    return row ? toDeck(row) : null
  }
})
