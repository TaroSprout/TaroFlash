import { inject, provide, shallowRef, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { Grade } from 'ts-fsrs'
import type { useSessionEngine } from './session-engine'
import type { useCardPreview } from './card-preview'
import type { RatingTimes } from './rating-times'

type SessionEngine = ReturnType<typeof useSessionEngine>
type CardPreview = ReturnType<typeof useCardPreview>

export type ActiveCardHandle = {
  fling: (grade: Grade) => void
  el: () => HTMLElement | undefined
}

export type SessionStudy = Pick<
  SessionEngine,
  | 'cards'
  | 'display_side'
  | 'current_index'
  | 'active_card'
  | 'next_card'
  | 'is_cover'
  | 'startSession'
  | 'flipCurrentCard'
> &
  Pick<CardPreview, 'next_card_side' | 'preview_style' | 'onDragProgress' | 'onNextCardFlipped'> & {
    loading: Ref<boolean>
    rating_times: ComputedRef<RatingTimes>
    saving: Ref<boolean>
    onEditUpdate: (side: 'front' | 'back', text: string) => Promise<void>
    onCardReviewed: (grade?: Grade) => Promise<void>
    registerActiveCard: (handle: ActiveCardHandle) => void
    unregisterActiveCard: (handle: ActiveCardHandle) => void
    flingActiveCard: (grade: Grade) => void
    activeCardEl: () => HTMLElement | undefined
  }

const SessionStudyKey: InjectionKey<SessionStudy> = Symbol('study-session.study')

export function useActiveCardHandle() {
  const active_card_handle = shallowRef<ActiveCardHandle | null>(null)

  function registerActiveCard(handle: ActiveCardHandle) {
    active_card_handle.value = handle
  }

  function unregisterActiveCard(handle: ActiveCardHandle) {
    if (active_card_handle.value === handle) active_card_handle.value = null
  }

  function flingActiveCard(grade: Grade) {
    active_card_handle.value?.fling(grade)
  }

  function activeCardEl() {
    return active_card_handle.value?.el()
  }

  return { registerActiveCard, unregisterActiveCard, flingActiveCard, activeCardEl }
}

export function provideSessionStudy(study: SessionStudy) {
  provide(SessionStudyKey, study)
}

export function useInjectedSessionStudy(): SessionStudy {
  const study = inject(SessionStudyKey)

  if (!study) throw new Error('No SessionStudy provided above this component')

  return study
}
