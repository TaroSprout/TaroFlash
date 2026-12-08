import { provide, type ComputedRef, type InjectionKey } from 'vue'
import type { SlottedKey } from '@shared/powerups'
import { injectRequired } from '@/composables/inject-required'
import type { DeckResolution } from '../deck-resolution'
import type { StudyInput } from '../session-inputs'
import type { RatingTimes } from './rating-times'
import type { useSessionChrome } from './session-page'
import type { ActiveCardHandles, StudyViewRefs } from './use-study-session'

export type SessionView = StudyViewRefs & {
  rating_times: ComputedRef<RatingTimes>
  round_loadout: ComputedRef<readonly SlottedKey[]>
}

export type SessionChrome = ReturnType<typeof useSessionChrome>

export type StudySessionContext = {
  view: SessionView
  dispatch: (input: StudyInput) => void
  handles: ActiveCardHandles
  decks: DeckResolution
  chrome: SessionChrome
}

const StudySessionContextKey: InjectionKey<StudySessionContext> = Symbol('study-session.context')

export function provideStudySessionContext(context: StudySessionContext) {
  provide(StudySessionContextKey, context)
}

export function useStudySessionContext(): StudySessionContext {
  return injectRequired(
    StudySessionContextKey,
    'No StudySessionContext provided above this component'
  )
}
