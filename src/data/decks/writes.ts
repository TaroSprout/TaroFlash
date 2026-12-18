import { eq, max } from 'drizzle-orm'
import { driverError, typedQueries, type Executor } from '@/platform/database'
import { defineRowWrites } from '@/sync'
import { decks } from './table'

const RANK_STEP = 1000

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
  const top_rank = max(decks.rank)

  const [row] = await typedQueries(db)
    .select({ top: top_rank })
    .from(decks)
    .where(belongs_to_member)
    .catch(driverError)

  const top = row?.top ?? 0

  return top + RANK_STEP
}

export const deckWrites = defineRowWrites({
  table: decks,
  format: 1,
  names: { create: 'create_deck', edit: 'edit_deck', delete: 'delete_deck' },
  editable: DECK_EDITABLE,
  fixed_at_create: ['rank'],
  clears: ['decks', 'cards', 'reviews', 'review_logs'],
  atCreate: async (db, member_id) => ({ rank: await nextRank(db, member_id) })
})
