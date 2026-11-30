import { flipSfx } from './card-flip'
import {
  categoryCardsOf,
  isAllSelected,
  pruneSelection,
  type CategoryMode,
  type CategoryView
} from './session-category'
import { NO_EFFECTS, type SfxEffect, type SliceInput, type Step } from './session-effects'
import { activeCardOf, lifecycleOf, type SessionState } from './session-progress'
import type { FaceSide } from './session-record-types'
import { IDLE, type Handoff } from './session-handoff'
import type { SummaryCategory } from './session-summary/aggregate'
import type { StudySession } from './session-types'

export type StudyOverlay =
  | { kind: 'settings'; resume_edit?: number }
  | { kind: 'edit'; card_id: number }

export type SummaryView = { kind: 'payout' } | { kind: 'stats' } | CategoryView

export type SessionPosition =
  | { phase: 'study'; stage: 'loading' | 'cover'; overlay: { kind: 'settings' } | null }
  | { phase: 'study'; stage: 'studying'; overlay: StudyOverlay | null }
  | { phase: 'summary'; view: SummaryView }

export type NavStep =
  | { overlay: StudyOverlay | null }
  | { view: SummaryView }
  | { leave: true }
  | { exit: true }

export type ViewStep = Extract<NavStep, { view: SummaryView }>

type PositionStep = Extract<NavStep, { overlay: StudyOverlay | null } | { view: SummaryView }>

export const PAYOUT_VIEW: SummaryView = { kind: 'payout' }

const STATS_VIEW: SummaryView = { kind: 'stats' }
const BROWSING: CategoryMode = { kind: 'browsing' }
const NO_SELECTION: readonly number[] = []
const SETTINGS = { kind: 'settings' } as const

export const START_POSITION: SessionPosition = { phase: 'study', stage: 'loading', overlay: null }

export function positionOn(
  position: SessionPosition,
  { session }: Pick<SliceInput, 'session'>,
  handoff: Handoff = IDLE
): SessionPosition {
  if (handoff.phase === 'flinging' && isStudyingStage(position)) return position

  const state = lifecycleOf(session)

  if (state === 'summary') return summaryOn(position, session)

  const overlay = position.phase === 'study' ? position.overlay : null
  const active_card_id = activeCardOf(session)?.id
  const live = liveStudyOverlay(overlay, active_card_id)

  return studyPosition(state, live)
}

export function positionAfter(position: SessionPosition, step: PositionStep): SessionPosition {
  if ('view' in step) return withView(position, step.view)
  if (position.phase !== 'study') return position

  return studyPosition(position.stage, step.overlay)
}

function withView(position: SessionPosition, view: SummaryView): SessionPosition {
  if (position.phase !== 'summary') return position

  return { phase: 'summary', view }
}

function studyPosition(
  state: Exclude<SessionState, 'summary'>,
  overlay: StudyOverlay | null
): SessionPosition {
  if (state === 'studying') return { phase: 'study', stage: state, overlay }

  return { phase: 'study', stage: state, overlay: overlay?.kind === 'settings' ? SETTINGS : null }
}

function summaryOn(position: SessionPosition, session: StudySession): SessionPosition {
  if (position.phase !== 'summary') return { phase: 'summary', view: PAYOUT_VIEW }

  const category = categoryViewOf(position)

  if (!category) return position

  const cards = categoryCardsOf(session, category.category)

  if (cards.length === 0) return { phase: 'summary', view: STATS_VIEW }

  const mode = pruneSelection(category.mode, cards)

  if (mode === category.mode) return position

  return { phase: 'summary', view: { ...category, mode } }
}

function liveStudyOverlay(
  overlay: StudyOverlay | null,
  active_card_id: number | undefined
): StudyOverlay | null {
  if (overlay?.kind === 'edit') return overlay.card_id === active_card_id ? overlay : null
  if (overlay?.resume_edit !== undefined && overlay.resume_edit !== active_card_id) {
    return { kind: 'settings' }
  }

  return overlay
}

export function backFrom(position: SessionPosition): NavStep {
  if (position.phase === 'summary') return backFromView(position.view)
  if (position.overlay?.kind !== 'settings') return { leave: true }

  const resume_edit = 'resume_edit' in position.overlay ? position.overlay.resume_edit : undefined
  return { overlay: resume_edit === undefined ? null : { kind: 'edit', card_id: resume_edit } }
}

function backFromView(view: SummaryView): NavStep {
  if (view.kind === 'payout') return { leave: true }
  if (view.kind === 'stats') return { view: PAYOUT_VIEW }
  if (view.mode.kind === 'editing') return { view: { ...view, mode: BROWSING } }

  return { view: STATS_VIEW }
}

export function dismissFrom(position: SessionPosition): NavStep {
  const settings_before_start =
    position.phase === 'study' &&
    position.stage !== 'studying' &&
    position.overlay?.kind === 'settings'

  if (settings_before_start) return { exit: true }

  return backFrom(position)
}

export function settingsFrom(position: SessionPosition): NavStep | null {
  if (position.phase !== 'study') return null
  if (position.overlay === null) return { overlay: { kind: 'settings' } }
  if (position.overlay.kind !== 'edit') return null

  return { overlay: { kind: 'settings', resume_edit: position.overlay.card_id } }
}

export function editFrom(
  position: SessionPosition,
  active_card_id: number | undefined
): NavStep | null {
  if (!isBareStudying(position) || active_card_id === undefined) return null

  return { overlay: { kind: 'edit', card_id: active_card_id } }
}

export function stopEditFrom(position: SessionPosition): NavStep | null {
  if (editCardOf(position) !== undefined) return { overlay: null }

  const category = categoryViewOf(position)

  if (category?.mode.kind !== 'editing') return null

  return { view: { ...category, mode: BROWSING } }
}

export function statsFrom(position: SessionPosition): NavStep | null {
  if (position.phase !== 'summary' || position.view.kind !== 'payout') return null

  return { view: STATS_VIEW }
}

export function categoryFrom(
  position: SessionPosition,
  session: StudySession,
  category: SummaryCategory
): NavStep | null {
  if (position.phase !== 'summary' || position.view.kind !== 'stats') return null
  if (categoryCardsOf(session, category).length === 0) return null

  return { view: { kind: 'category', category, mode: BROWSING } }
}

export function closeCategoryFrom(position: SessionPosition): NavStep | null {
  if (!categoryViewOf(position)) return null

  return { view: STATS_VIEW }
}

export function summaryEditFrom(position: SessionPosition, card_id: number): NavStep | null {
  const category = categoryViewOf(position)

  if (category?.mode.kind !== 'browsing') return null

  return { view: { ...category, mode: { kind: 'editing', card_id, side: 'front' } } }
}

export function selectCardFrom(position: SessionPosition, card_id: number): ViewStep | null {
  const category = categoryViewOf(position)

  if (category?.mode.kind === 'browsing') return withSelection(category, [card_id])
  if (category?.mode.kind !== 'selecting') return null

  const { selected } = category.mode
  const next = selected.includes(card_id)
    ? selected.filter((id) => id !== card_id)
    : [...selected, card_id]

  return withSelection(category, next)
}

export function toggleSelectingFrom(position: SessionPosition): ViewStep | null {
  const category = categoryViewOf(position)

  if (category?.mode.kind === 'selecting') return withMode(category, BROWSING)
  if (category?.mode.kind !== 'browsing') return null

  return withSelection(category, NO_SELECTION)
}

export function selectAllFrom(
  position: SessionPosition,
  card_ids: readonly number[]
): ViewStep | null {
  const category = categoryViewOf(position)

  if (category?.mode.kind !== 'selecting') return null

  const all_selected = isAllSelected(category.mode.selected, card_ids)

  return withSelection(category, all_selected ? NO_SELECTION : card_ids)
}

export function flipEditorFrom(position: SessionPosition): ViewStep | null {
  const category = categoryViewOf(position)

  if (category?.mode.kind !== 'editing') return null

  const side: FaceSide = category.mode.side === 'front' ? 'back' : 'front'

  return withMode(category, { ...category.mode, side })
}

export function editorFlipStep(position: SessionPosition): Step<SessionPosition, SfxEffect> {
  const category = categoryViewOf(position)
  const step = flipEditorFrom(position)

  if (category?.mode.kind !== 'editing' || !step) return { state: position, effects: NO_EFFECTS }

  const sfx = flipSfx(category.mode.side === 'front')

  return { state: positionAfter(position, step), effects: [sfx] }
}

function withMode(category: CategoryView, mode: CategoryMode): ViewStep {
  return { view: { ...category, mode } }
}

function withSelection(category: CategoryView, selected: readonly number[]): ViewStep {
  return withMode(category, { kind: 'selecting', selected })
}

function isStudyingStage(position: SessionPosition): boolean {
  return position.phase === 'study' && position.stage === 'studying'
}

export function isBareStudying(position: SessionPosition): boolean {
  return position.phase === 'study' && position.stage === 'studying' && position.overlay === null
}

export function editCardOf(position: SessionPosition): number | undefined {
  if (position.phase !== 'study' || position.overlay?.kind !== 'edit') return undefined

  return position.overlay.card_id
}

export function categoryViewOf(position: SessionPosition): CategoryView | null {
  if (position.phase !== 'summary' || position.view.kind !== 'category') return null

  return position.view
}
