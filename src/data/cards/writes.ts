import { and, eq, inArray } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { defineRowWrites } from '@/sync'
import { decks } from '../decks'
import { rankBetween, type RankNeighbours } from '../rank'
import { topRank } from '../top-rank'
import { cards } from './table'

const CARD_EDITABLE = ['front_text', 'back_text', 'note'] as const

export type CardFields = Partial<Pick<typeof cards.$inferInsert, (typeof CARD_EDITABLE)[number]>>

export type NewCard = CardFields & { deck_id: string; after: string | null; before: string | null }

type DeckPlace = { member_id: string; deck_id: string }

const cardRows = defineRowWrites<typeof cards, NewCard>({
  table: cards,
  format: 1,
  names: { create: 'create_card', edit: 'edit_card', delete: 'delete_card' },
  editable: CARD_EDITABLE,
  fixed_at_create: ['deck_id', 'rank'],
  clears: ['cards', 'reviews', 'review_logs', 'card_mods'],
  parent: { table: decks, key: 'deck_id' },
  atCreate: rankForNewCard
})

export const cardWrites = {
  createCard: cardRows.create,
  editCard: cardRows.edit,
  deleteCard: cardRows.delete
}

function inDeck({ member_id, deck_id }: DeckPlace) {
  const same_member = eq(cards.member_id, member_id)
  const same_deck = eq(cards.deck_id, deck_id)

  return and(same_member, same_deck)
}

function lastRank(db: Executor, place: DeckPlace) {
  const in_deck = inDeck(place)
  const source = { table: cards, column: cards.rank, where: in_deck }

  return topRank(db, source)
}

async function rankOf(db: Executor, place: DeckPlace, ids: string[]) {
  const in_deck = inDeck(place)
  const named = inArray(cards.id, ids)
  const where = and(in_deck, named)

  const rows = await typedQueries(db)
    .select({ id: cards.id, rank: cards.rank })
    .from(cards)
    .where(where)
    .catch(driverError)

  const entries = rows.map((row) => [row.id, row.rank] as const)

  return new Map(entries)
}

function namedRank(ranks: Map<string, string>, id: string | null) {
  if (id === null) return null

  const rank = ranks.get(id)

  if (rank === undefined) throw new Error(`Neighbour card ${id} is not in this deck`)

  return rank
}

async function neighbourRanks(db: Executor, place: DeckPlace, card: NewCard) {
  const { after, before } = card

  if (after === null && before === null) {
    const prev = await lastRank(db, place)

    return { prev, next: null } satisfies RankNeighbours
  }

  const ids = [after, before].filter((id) => id !== null)
  const ranks = await rankOf(db, place, ids)

  return { prev: namedRank(ranks, after), next: namedRank(ranks, before) } satisfies RankNeighbours
}

async function rankForNewCard(tx: Executor, member_id: string, card: NewCard) {
  const place = { member_id, deck_id: card.deck_id }
  const neighbours = await neighbourRanks(tx, place, card)
  const rank = rankBetween(neighbours)

  return { rank }
}
