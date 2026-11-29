import { provide, type InjectionKey } from 'vue'
import type { Grade } from 'ts-fsrs'
import { injectRequired } from '@/composables/inject-required'
import { useCardPreview } from './card-preview'
import type { UseSessionPresenter } from './use-session-presenter'

export type { ActiveCardHandle } from './use-session-presenter'

export type CardStage = ReturnType<typeof useCardStage>

const CardStageKey: InjectionKey<CardStage> = Symbol('study-session.card-stage')

export function useCardStage(presenter: UseSessionPresenter) {
  const preview = useCardPreview({
    previewed_id: () => presenter.preview_card.value?.id,
    covered_by: () => presenter.announcement.value?.key
  })

  function flingActiveCard(grade: Grade) {
    presenter.dispatch({ type: 'intent', intent: { kind: 'grade', grade } })
  }

  return {
    preview_card: presenter.preview_card,
    handoff: presenter.handing_off,
    next_card_side: presenter.preview_side,
    announcement: presenter.announcement,
    preview_style: preview.preview_style,
    onDragProgress: preview.onDragProgress,
    dispatch: presenter.dispatch,
    flingActiveCard,
    registerActiveCard: presenter.registerActiveCard,
    unregisterActiveCard: presenter.unregisterActiveCard,
    activeCardEl: presenter.activeCardEl
  }
}

export function provideCardStage(stage: CardStage) {
  provide(CardStageKey, stage)
}

export function useInjectedCardStage(): CardStage {
  return injectRequired(CardStageKey, 'No CardStage provided above this component')
}
