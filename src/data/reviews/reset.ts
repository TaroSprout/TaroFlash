import { and, eq, inArray } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { defineWrite, joinChanges, removedWhen, type WriteContext } from '@/sync'
import { cards } from '../cards'
import { reviewLogs } from '../review-logs'
import { reviews } from './table'

export type ResetDeckReviewsArgs = { deck_id: string }

function deckCards(tx: Executor, deck_id: string, member_id: string) {
  const same_deck = eq(cards.deck_id, deck_id)
  const same_member = eq(cards.member_id, member_id)
  const in_deck = and(same_deck, same_member)

  return typedQueries(tx).select({ id: cards.id }).from(cards).where(in_deck)
}

function deleteEntries(tx: Executor, deck_id: string, member_id: string) {
  const deck_cards = deckCards(tx, deck_id, member_id)
  const same_member = eq(reviewLogs.member_id, member_id)
  const in_deck = inArray(reviewLogs.card_id, deck_cards)
  const where = and(same_member, in_deck)

  return typedQueries(tx)
    .delete(reviewLogs)
    .where(where)
    .returning({ id: reviewLogs.id })
    .catch(driverError)
}

function deleteStates(tx: Executor, deck_id: string, member_id: string) {
  const deck_cards = deckCards(tx, deck_id, member_id)
  const same_member = eq(reviews.member_id, member_id)
  const in_deck = inArray(reviews.card_id, deck_cards)
  const where = and(same_member, in_deck)

  return typedQueries(tx)
    .delete(reviews)
    .where(where)
    .returning({ card_id: reviews.card_id })
    .catch(driverError)
}

async function applyReset(tx: Executor, args: ResetDeckReviewsArgs, member_id: string) {
  const entries = await deleteEntries(tx, args.deck_id, member_id)
  const states = await deleteStates(tx, args.deck_id, member_id)
  const entry_changes = removedWhen(entries, reviewLogs)
  const state_changes = removedWhen(states, reviews)

  return joinChanges(entry_changes, state_changes)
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
