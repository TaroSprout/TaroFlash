import { useUpsertDeckMutation } from '@/api/decks'
import { useNoticeStore } from '@/stores/notice-store'

export function useDeckActions() {
  const notice = useNoticeStore()
  const upsert_mutation = useUpsertDeckMutation()

  async function createDeck(deck: Deck): Promise<Deck | null> {
    try {
      return await upsert_mutation.mutateAsync(deck)
    } catch {
      notice.error('toast.error.deck-create-failed')
      return null
    }
  }

  /** Persist changes to an existing deck. Returns null if the write fails. */
  async function updateDeck(deck: Deck): Promise<Deck | null> {
    try {
      return await upsert_mutation.mutateAsync(deck)
    } catch {
      return null
    }
  }

  return { createDeck, updateDeck }
}
