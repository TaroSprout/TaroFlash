import { and, asc, eq } from 'drizzle-orm'
import { driverError, typedQueries } from '@/platform/database'
import { defineRead } from '../live-read'
import { decks } from './table'

export const deckList = defineRead({
  tables: [decks],
  run: (db, member_id) => {
    const belongs_to_member = eq(decks.member_id, member_id)
    const by_rank = asc(decks.rank)
    const by_id = asc(decks.id)

    return typedQueries(db)
      .select()
      .from(decks)
      .where(belongs_to_member)
      .orderBy(by_rank, by_id)
      .catch(driverError)
  }
})

export const deckById = defineRead({
  tables: [decks],
  run: async (db, member_id, id: string) => {
    const belongs_to_member = eq(decks.member_id, member_id)
    const named = eq(decks.id, id)
    const where = and(belongs_to_member, named)

    const rows = await typedQueries(db)
      .select()
      .from(decks)
      .where(where)
      .limit(1)
      .catch(driverError)

    return rows[0] ?? null
  }
})
