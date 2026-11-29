import { provide, shallowRef, type ComputedRef, type InjectionKey } from 'vue'
import { injectRequired } from '@/composables/inject-required'
import type { Grade } from 'ts-fsrs'
import { useCardHandoff } from './card-handoff'
import { useCardPreview } from './card-preview'
import type { useActiveCardStudy } from './active-card-study'
import type { useAwardAnnouncer } from './award-announcer'
import type { StudyCard } from '../session-progress'

type ActiveCardStudy = ReturnType<typeof useActiveCardStudy>
type AwardAnnouncer = ReturnType<typeof useAwardAnnouncer>

export type ActiveCardHandle = {
  fling: (grade: Grade) => void
  el: () => HTMLElement | undefined
}

type CardStageDeps = {
  active_card: ComputedRef<StudyCard | undefined>
  next_card: ComputedRef<StudyCard | undefined>
  study: Pick<ActiveCardStudy, 'canReview' | 'gradeActiveCard' | 'startingSideForCard'>
  announcer: Pick<AwardAnnouncer, 'current' | 'settle' | 'drained'>
}

export type CardStage = ReturnType<typeof useCardStage>

const CardStageKey: InjectionKey<CardStage> = Symbol('study-session.card-stage')

export function useCardStage({ active_card, next_card, study, announcer }: CardStageDeps) {
  const card_handoff = useCardHandoff({ next_card, active_card })

  const preview = useCardPreview({
    previewed_id: () => card_handoff.preview_card.value?.id,
    covered_by: () => announcer.current.value?.key
  })

  const active_card_handle = useActiveCardHandle()

  async function onCardReviewed(rating: Grade) {
    if (!study.canReview()) return

    const incoming = next_card.value

    study.gradeActiveCard(rating)

    if (!incoming) return

    card_handoff.startHandoff()
    await announcer.drained()

    return flipInIncoming(incoming.id)
  }

  function flipInIncoming(incoming_id: number) {
    const active = active_card.value

    if (!study.canReview() || active?.id !== incoming_id) return card_handoff.endHandoff()

    const side = study.startingSideForCard(active)
    return card_handoff.awaitFlip(side)
  }

  return {
    next_card_side: card_handoff.next_card_side,
    preview_card: card_handoff.preview_card,
    handoff: card_handoff.handoff,
    onNextCardFlipped: card_handoff.onNextCardFlipped,
    settleFlip: card_handoff.settleFlip,
    preview_style: preview.preview_style,
    onDragProgress: preview.onDragProgress,
    announcement: announcer.current,
    onAnnouncementDone: announcer.settle,
    onCardReviewed,
    ...active_card_handle
  }
}

function useActiveCardHandle() {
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

export function provideCardStage(stage: CardStage) {
  provide(CardStageKey, stage)
}

export function useInjectedCardStage(): CardStage {
  return injectRequired(CardStageKey, 'No CardStage provided above this component')
}
