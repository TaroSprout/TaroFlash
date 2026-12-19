import { and, asc, eq } from 'drizzle-orm'
import { driverError, typedQueries } from '@/platform/database'
import { defineRead } from '../live-read'
import { cards } from './table'

export const deckCards = defineRead({
  tables: [cards],
  run: (db, member_id, deck_id: string) => {
    const belongs_to_member = eq(cards.member_id, member_id)
    const in_deck = eq(cards.deck_id, deck_id)
    const where = and(belongs_to_member, in_deck)
    const by_rank = asc(cards.rank)
    const by_id = asc(cards.id)

    return typedQueries(db)
      .select()
      .from(cards)
      .where(where)
      .orderBy(by_rank, by_id)
      .catch(driverError)
  }
})
