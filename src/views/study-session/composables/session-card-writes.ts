import { ref } from 'vue'
import { useCardMutations } from '@/composables/card'
import { useCardPrompts } from '@/composables/card-prompts'
import { useNoticeStore } from '@/stores/notice-store'
import type { StudyCard } from '../session-progress'
import type { SessionDispatch } from './use-study-session'

export type CardFace = 'front' | 'back'

export type SessionCardWrites = ReturnType<typeof useSessionCardWrites>

export function faceValues(side: CardFace, text: string): Partial<Card> {
  return { [`${side}_text`]: text }
}

export function useSessionCardWrites(dispatch: SessionDispatch) {
  const notice = useNoticeStore()
  const { confirmDelete, openMoveModal } = useCardPrompts()
  const mutations = useCardMutations(() => undefined)
  const saving = ref(false)

  async function save(card: StudyCard, values: Partial<Card>) {
    saving.value = true
    try {
      await mutations.saveCard(card, values)
      dispatch({ type: 'card-edited', card_id: card.id, values })
    } catch {
      notice.error('toast.error.card-save-failed')
    } finally {
      saving.value = false
    }
  }

  async function remove(cards: StudyCard[]): Promise<StudyCard[]> {
    if (cards.length === 0) return []
    if (!(await confirmDelete(cards.length))) return []

    try {
      await mutations.deleteCards({ cards })
    } catch {
      notice.error('toast.error.delete-cards-failed')
      return []
    }

    return dropped(cards)
  }

  async function move(cards: StudyCard[]): Promise<StudyCard[]> {
    if (cards.length === 0) return []

    const source_deck_ids = sourceDecksOf(cards)
    const current_deck_id = soleDeckOf(source_deck_ids)
    const card_ids = cards.map((card) => card.id)

    async function moveTo(target_deck_id: number) {
      await mutations.moveCards({ target_deck_id, card_ids, source_deck_ids })
    }

    const result = await openMoveModal(cards, cards.length, current_deck_id, moveTo)

    if (!result) return []

    const departed = cards.filter((card) => card.deck_id !== result.deck_id)

    return dropped(departed)
  }

  function dropped(cards: StudyCard[]): StudyCard[] {
    for (const card of cards) dispatch({ type: 'card-removed', card_id: card.id })

    return cards
  }

  return { saving, save, remove, move }
}

function sourceDecksOf(cards: StudyCard[]): number[] {
  const deck_ids = cards.map((card) => card.deck_id)
  const known = deck_ids.filter((id): id is number => id !== undefined)

  return [...new Set(known)]
}

function soleDeckOf(deck_ids: number[]): number | undefined {
  return deck_ids.length === 1 ? deck_ids[0] : undefined
}
