import { eq } from 'drizzle-orm'
import type { Executor } from '@/platform/database'
import { defineRowWrites } from '@/sync'
import { rankBetween } from '../rank'
import { topRank } from '../top-rank'
import { decks } from './table'

const DECK_EDITABLE = [
  'title',
  'description',
  'tags',
  'study_config',
  'cover_config',
  'card_attributes'
] as const

export type DeckFields = Partial<Pick<typeof decks.$inferInsert, (typeof DECK_EDITABLE)[number]>>

async function nextRank(db: Executor, member_id: string) {
  const belongs_to_member = eq(decks.member_id, member_id)
  const source = { table: decks, column: decks.rank, where: belongs_to_member }

  const prev = await topRank(db, source)

  return rankBetween({ prev, next: null })
}

const deckRows = defineRowWrites<typeof decks, DeckFields>({
  table: decks,
  format: 1,
  names: { create: 'create_deck', edit: 'edit_deck', delete: 'delete_deck' },
  editable: DECK_EDITABLE,
  fixed_at_create: ['rank'],
  clears: ['decks', 'cards', 'reviews', 'review_logs', 'card_mods'],
  atCreate: async (tx, member_id) => ({ rank: await nextRank(tx, member_id) })
})

export const deckWrites = {
  createDeck: deckRows.create,
  editDeck: deckRows.edit,
  deleteDeck: deckRows.delete
}
