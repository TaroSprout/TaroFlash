import { and, asc, eq, getTableColumns } from 'drizzle-orm'
import { driverError, typedQueries } from '@/platform/database'
import { defineRead } from '@/sync'
import { cards, reviews } from '../tables'

export const deckCards = defineRead({
  tables: [cards, reviews],
  run: (db, member_id, deck_id: string) => {
    const belongs_to_member = eq(cards.member_id, member_id)
    const in_deck = eq(cards.deck_id, deck_id)
    const where = and(belongs_to_member, in_deck)
    const same_card = eq(reviews.card_id, cards.id)
    const same_member = eq(reviews.member_id, cards.member_id)
    const own_review = and(same_card, same_member)
    const card_columns = getTableColumns(cards)
    const by_rank = asc(cards.rank)
    const by_id = asc(cards.id)

    return typedQueries(db)
      .select({ ...card_columns, review: reviews })
      .from(cards)
      .leftJoin(reviews, own_review)
      .where(where)
      .orderBy(by_rank, by_id)
      .catch(driverError)
  }
})
