import { computed, type Ref } from 'vue'
import type { ActionSet } from '@/game/input'
import type { CardFace, Session, SessionInput } from '@/game/session/machine'
import { currentCard } from '@/game/session/round'
import type { SwipeDirection, TableSpace } from '@/game/stage'
import { emitSfx } from '@/sfx/bus'

export type Studying = {
  session: Readonly<Ref<Session>>
  send: (input: SessionInput) => void
  space: Readonly<Ref<TableSpace | null>>
}

type Gestures = {
  onTap: () => void
  onSwipe: (direction: SwipeDirection) => void
  onAim: () => void
}

export function useStudyActions({ session, send, space }: Studying) {
  const gestures = computed<Gestures | null>(() => {
    const current = session.value

    if (!space.value || current.phase !== 'studying') return null

    const card = currentCard(current.round)

    return card ? gesturesOn(card.card_id, current.face.side) : null
  })

  const action_set = computed<ActionSet | null>(() =>
    gestures.value ? actionSetOf(gestures.value) : null
  )

  function gesturesOn(card_id: string, side: CardFace['side']): Gestures {
    return {
      onTap: () => flip(side),
      onSwipe: (direction) => answer(card_id, direction),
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

  return { gestures, action_set }
}

function actionSetOf({ onTap, onSwipe }: Gestures): ActionSet {
  return {
    kind: 'studying',
    run: { flip: onTap, pass: () => onSwipe('right'), fail: () => onSwipe('left') }
  }
}
