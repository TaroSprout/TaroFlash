import { useCardMutations } from '@/composables/card'
import { useCardPrompts } from '@/composables/card-prompts'
import type { SessionIntent } from '../session-presenter'
import type { StudyCard } from '../session-progress'

export type CardFace = 'front' | 'back'

export type SessionCardWrites = ReturnType<typeof useSessionCardWrites>

export function faceValues(side: CardFace, text: string): Partial<Card> {
  return { [`${side}_text`]: text }
}

export function useSessionCardWrites(intend: (intent: SessionIntent) => void) {
  const { confirmDelete, openMoveModal } = useCardPrompts()
  const mutations = useCardMutations(() => undefined)

  function save(card: StudyCard, values: Partial<Card>) {
    intend({ kind: 'save-card', card_id: card.id, values })
  }

  async function remove(cards: StudyCard[]): Promise<StudyCard[]> {
    if (cards.length === 0) return []
    if (!(await confirmDelete(cards.length))) return []

    const card_ids = idsOf(cards)

    intend({ kind: 'delete-cards', card_ids })

    return cards
  }

  async function move(cards: StudyCard[]): Promise<StudyCard[]> {
    if (cards.length === 0) return []

    const source_deck_ids = sourceDecksOf(cards)
    const current_deck_id = soleDeckOf(source_deck_ids)
    const card_ids = idsOf(cards)

    async function moveTo(target_deck_id: number) {
      await mutations.moveCards({ target_deck_id, card_ids, source_deck_ids })
    }

    const result = await openMoveModal(cards, cards.length, current_deck_id, moveTo)

    if (!result) return []

    const departed = cards.filter((card) => card.deck_id !== result.deck_id)
    const departed_ids = idsOf(departed)

    intend({ kind: 'cards-moved', card_ids: departed_ids })

    return departed
  }

  return { save, remove, move }
}

function idsOf(cards: StudyCard[]): number[] {
  return cards.map((card) => card.id)
}

function sourceDecksOf(cards: StudyCard[]): number[] {
  const deck_ids = cards.map((card) => card.deck_id)
  const known = deck_ids.filter((id): id is number => id !== undefined)

  return [...new Set(known)]
}

function soleDeckOf(deck_ids: number[]): number | undefined {
  return deck_ids.length === 1 ? deck_ids[0] : undefined
}
