import { and, eq, inArray } from 'drizzle-orm'
import { driverError, type TypedQueries } from '@/platform/database'
import { defineWrite, type WriteContext } from '@/sync'
import { cards } from '../cards'
import { reviewLogs } from '../review-logs'
import { reviews } from './table'

export type ResetDeckReviewsArgs = { deck_id: string }

function deckCards(tx: TypedQueries, deck_id: string, member_id: string) {
  const same_deck = eq(cards.deck_id, deck_id)
  const same_member = eq(cards.member_id, member_id)
  const in_deck = and(same_deck, same_member)

  return tx.select({ id: cards.id }).from(cards).where(in_deck)
}

function deleteEntries(tx: TypedQueries, deck_id: string, member_id: string) {
  const deck_cards = deckCards(tx, deck_id, member_id)
  const same_member = eq(reviewLogs.member_id, member_id)
  const in_deck = inArray(reviewLogs.card_id, deck_cards)
  const where = and(same_member, in_deck)

  return tx.delete(reviewLogs).where(where).catch(driverError)
}

function deleteStates(tx: TypedQueries, deck_id: string, member_id: string) {
  const deck_cards = deckCards(tx, deck_id, member_id)
  const same_member = eq(reviews.member_id, member_id)
  const in_deck = inArray(reviews.card_id, deck_cards)
  const where = and(same_member, in_deck)

  return tx.delete(reviews).where(where).catch(driverError)
}

async function applyReset(tx: TypedQueries, args: ResetDeckReviewsArgs, member_id: string) {
  await deleteEntries(tx, args.deck_id, member_id)
  await deleteStates(tx, args.deck_id, member_id)
}

function buildReset(_ctx: WriteContext, input: ResetDeckReviewsArgs): ResetDeckReviewsArgs {
  return { deck_id: input.deck_id }
}

export const resetDeckReviewsWrite = defineWrite({
  name: 'reset_deck_reviews',
  format: 1,
  build: buildReset,
  apply: applyReset
})
