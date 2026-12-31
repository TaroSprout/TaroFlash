import { computed, type Ref } from 'vue'
import Flashcard from '@/game/components/flashcard.vue'
import type { CardFace, Session, SessionInput } from '@/game/session/machine'
import type { Arrangement, Placement, StageObject, SwipeDirection, TableSpace } from '@/game/stage'
import { emitSfx } from '@/sfx/bus'
import { loadoutCards } from './loadout'
import { journeyTo, STUDY_DRAG } from './study-moves'
import { placementOf, spotOf, type StudySpot } from './study-spots'

export type StudyScene = {
  session: Readonly<Ref<Session>>
  send: (input: SessionInput) => void
  cards: readonly Card[]
  space: Readonly<Ref<TableSpace | null>>
  is_hand_open: Readonly<Ref<boolean>>
}

export function useStudyScene({ session, send, cards, space, is_hand_open }: StudyScene) {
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

    return { ...card, props: { ...props, side }, ...actionsOn(id, side) }
  }

  function actionsOn(card_id: string, side: CardFace['side']) {
    return {
      drag: STUDY_DRAG,
      onTap: () => flip(side),
      onSwipe: (direction: SwipeDirection) => answer(card_id, direction),
      onAim: () => emitSfx('gesture.zone-cross')
    }
  }

  function flip(side: CardFace['side']) {
    emitSfx(side === 'prompt' ? 'card.flip-away' : 'card.flip-back')
    send({ type: 'flip' })
  }

  function answer(card_id: string, direction: SwipeDirection) {
    const passed = direction === 'right'

    send({ type: 'answer', card_id, passed })
    emitSfx(passed ? 'card.grade-good' : 'card.grade-again')
  }

  return arrangement
}
