import { provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { injectRequired } from '@/composables/inject-required'
import type { Grade } from 'ts-fsrs'
import type { RatingTimes } from './rating-times'
import type { StudyCard } from '../session-progress'

export type SessionStudy = {
  cards: ComputedRef<StudyCard[]>
  display_side: ComputedRef<CardSide>
  current_index: ComputedRef<number>
  active_card: ComputedRef<StudyCard | undefined>
  next_card: ComputedRef<StudyCard | undefined>
  is_cover: ComputedRef<boolean>
  can_start: ComputedRef<boolean>
  startSession: () => void
  flipCurrentCard: () => void
  loading: ComputedRef<boolean>
  rating_times: ComputedRef<RatingTimes>
  primed_grade: ComputedRef<Grade | null>
  saving: Ref<boolean>
  onEditUpdate: (side: 'front' | 'back', text: string) => Promise<void>
}

const SessionStudyKey: InjectionKey<SessionStudy> = Symbol('study-session.study')

export function provideSessionStudy(study: SessionStudy) {
  provide(SessionStudyKey, study)
}

export function useInjectedSessionStudy(): SessionStudy {
  return injectRequired(SessionStudyKey, 'No SessionStudy provided above this component')
}
