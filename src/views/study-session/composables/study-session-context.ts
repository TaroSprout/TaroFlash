import { provide, type ComputedRef, type InjectionKey } from 'vue'
import { injectRequired } from '@/composables/inject-required'
import type { DeckResolution } from '../deck-resolution'
import type { PresentInput } from '../session-presenter'
import type { RatingTimes } from './rating-times'
import type { ActiveCardHandles, PresenterViewRefs } from './use-session-presenter'
import type { SummaryEditorHandle } from './summary-card-edit'
import type { SummarySelection } from './summary-selection'

export type SessionView = PresenterViewRefs & {
  rating_times: ComputedRef<RatingTimes>
}

export type SessionHandles = ActiveCardHandles & {
  registerEditor: (handle: SummaryEditorHandle) => void
  unregisterEditor: (handle: SummaryEditorHandle) => void
}

export type SummarySelectionSlot = Pick<
  SummarySelection,
  | 'category_cards'
  | 'selection'
  | 'selectAll'
  | 'onSelectCard'
  | 'onOpenCategory'
  | 'toggleSelecting'
>

export type SessionWrites = {
  active: {
    onEditUpdate: (side: 'front' | 'back', text: string) => void
    onMove: () => Promise<void>
    onDelete: () => Promise<void>
  }
  summary: Pick<
    SummarySelection,
    | 'editing_card'
    | 'onEditUpdate'
    | 'onDeleteSelected'
    | 'onMoveSelected'
    | 'onDeleteCard'
    | 'onMoveCard'
  >
}

export type StudySessionContext = {
  view: SessionView
  dispatch: (input: PresentInput) => void
  handles: SessionHandles
  decks: DeckResolution
  selection: SummarySelectionSlot
  writes: SessionWrites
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
