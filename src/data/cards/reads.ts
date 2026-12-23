import { and, asc, eq, getTableColumns } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { defineRead } from '@/sync'
import { cards, reviews } from '../tables'
import { withoutNulls } from '../without-nulls'

type ReviewedCard = Awaited<ReturnType<typeof reviewedCards>>[number]

function toCard({ review: stored_review, ...stored_card }: ReviewedCard): Card {
  const card = withoutNulls(stored_card)

  if (!stored_review) return card

  const review = withoutNulls(stored_review) as Review

  return { ...card, review }
}

function reviewedCards(db: Executor, member_id: string, deck_id: string) {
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

export const deckCards = defineRead({
  tables: [cards, reviews],
  run: async (db, member_id, deck_id: string) => {
    const rows = await reviewedCards(db, member_id, deck_id)

    return rows.map(toCard)
  }
})
