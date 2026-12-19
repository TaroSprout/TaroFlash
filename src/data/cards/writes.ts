import { and, eq, inArray, max } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { defineRowWrites } from '@/sync'
import { decks } from '../decks'
import { rankBetween, type RankNeighbours } from '../rank'
import { cards } from './table'

const CARD_EDITABLE = ['front_text', 'back_text', 'note'] as const

export type CardFields = Partial<Pick<typeof cards.$inferInsert, (typeof CARD_EDITABLE)[number]>>

export type NewCard = CardFields & { deck_id: string; after: string | null; before: string | null }

type DeckPlace = { member_id: string; deck_id: string }

export const cardWrites = defineRowWrites({
  table: cards,
  format: 1,
  names: { create: 'create_card', edit: 'edit_card', delete: 'delete_card' },
  editable: CARD_EDITABLE,
  fixed_at_create: ['deck_id', 'rank'],
  clears: ['cards', 'reviews', 'review_logs'],
  parent: { table: decks, key: 'deck_id' }
})

function inDeck({ member_id, deck_id }: DeckPlace) {
  const same_member = eq(cards.member_id, member_id)
  const same_deck = eq(cards.deck_id, deck_id)

  return and(same_member, same_deck)
}

async function lastRank(db: Executor, place: DeckPlace) {
  const in_deck = inDeck(place)
  const top_rank = max(cards.rank)

  const [row] = await typedQueries(db)
    .select({ top: top_rank })
    .from(cards)
    .where(in_deck)
    .catch(driverError)

  return row?.top ?? null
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

export async function newCardChange(db: Executor, member_id: string, card: NewCard) {
  const { deck_id, front_text, back_text, note } = card
  const place = { member_id, deck_id }
  const neighbours = await neighbourRanks(db, place, card)
  const rank = rankBetween(neighbours)

  return cardWrites.createChange(db, member_id, { deck_id, front_text, back_text, note, rank })
}
