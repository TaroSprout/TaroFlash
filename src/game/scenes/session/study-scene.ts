import { computed, type Ref } from 'vue'
import Flashcard from '@/game/components/flashcard.vue'
import type { Arrangement, Placement, StageObject } from '@/game/stage'
import { loadoutCards } from './loadout'
import { useStudyActions, type Studying } from './study-actions'
import { journeyTo, STUDY_DRAG } from './study-moves'
import { placementOf, spotOf, type StudySpot } from './study-spots'

export type StudyScene = Studying & {
  cards: readonly Card[]
  is_hand_open: Readonly<Ref<boolean>>
}

export function useStudyScene({ session, send, cards, space, is_hand_open }: StudyScene) {
  const { gestures, action_set } = useStudyActions({ session, send, space })

  const arrangement = computed<Arrangement>(() => {
    const table = space.value

    if (!table) return []

    const { cards: dealt, loadout } = session.value.round
    const has_loadout = loadout.length > 0

    const studied = dealt.map(({ card_id }, index) => {
      const spot = spotOf(session.value, card_id)
      const placement = { ...placementOf(spot, table, { has_loadout }), depth: -index }

      return studyCard(card_id, spot, placement)
    })

    const slotted = loadoutCards(session.value, table, { is_hand_open: is_hand_open.value })

    return [...studied, ...slotted]
  })

  function studyCard(id: string, spot: StudySpot, placement: Placement): StageObject {
    const { front_text = '', back_text = '' } = cards.find((card) => card.id === id) ?? {}
    const journey = journeyTo(spot)
    const card = { id, component: Flashcard, placement, journey }
    const props = { front_text, back_text }

    if (session.value.phase !== 'studying' || spot !== 'current') return { ...card, props }

    const { side } = session.value.face

    return { ...card, props: { ...props, side }, drag: STUDY_DRAG, ...gestures.value }
  }

  return { arrangement, action_set }
}
