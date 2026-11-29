import { provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { injectRequired } from '@/composables/inject-required'
import type { DeckResolution } from '../deck-resolution'
import type { PresentInput } from '../session-presenter'
import type { StudyCard } from '../session-progress'
import type { RatingTimes } from './rating-times'
import type { ActiveCardHandles, PresenterViewRefs } from './use-session-presenter'
import type { SummaryEditorHandle } from './summary-card-edit'
import type { SummarySelection } from './summary-selection'
import type { CardReviewResult } from '@type/study-session'

export type SessionView = PresenterViewRefs & {
  cards: ComputedRef<StudyCard[]>
  results: ComputedRef<CardReviewResult[]>
  decks: ComputedRef<readonly SessionDeck[]>
  current_index: ComputedRef<number>
  active_card: ComputedRef<StudyCard | undefined>
  is_cover: ComputedRef<boolean>
  can_start: ComputedRef<boolean>
  loading: ComputedRef<boolean>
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
    saving: Ref<boolean>
    onEditUpdate: (side: 'front' | 'back', text: string) => Promise<void>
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
