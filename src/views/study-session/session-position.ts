import {
  categoryStep,
  categoryViewOn,
  openCategoryView,
  stopEditing,
  type CategoryAction,
  type CategoryView
} from './category-view'
import { NO_EFFECTS, type SfxEffect, type SliceInput, type Step } from './session-effects'
import { activeCardOf, lifecycleOf, type SessionState } from './session-progress'
import { isRestoring } from './session-boot'
import { IDLE, type Handoff } from './session-handoff'
import type { SummaryCategory } from './session-summary/aggregate'
import type { StudySession } from './session-types'

export type StudyOverlay =
  | { kind: 'settings'; resume_edit?: number }
  | { kind: 'edit'; card_id: number }

export type SummaryView = { kind: 'payout' } | { kind: 'stats' } | CategoryView

export type SessionPosition =
  | {
      phase: 'study'
      stage: 'loading' | 'resuming' | 'cover'
      overlay: { kind: 'settings' } | null
    }
  | { phase: 'study'; stage: 'hand'; overlay: null }
  | { phase: 'study'; stage: 'studying'; overlay: StudyOverlay | null }
  | { phase: 'summary'; view: SummaryView }

export type NavStep =
  | { overlay: StudyOverlay | null }
  | { view: SummaryView }
  | { hand: boolean }
  | { leave: true }
  | { exit: true }

type PositionStep = Extract<
  NavStep,
  { overlay: StudyOverlay | null } | { view: SummaryView } | { hand: boolean }
>

export const PAYOUT_VIEW: SummaryView = { kind: 'payout' }

const STATS_VIEW: SummaryView = { kind: 'stats' }
const SETTINGS = { kind: 'settings' } as const

const HAND_POSITION: SessionPosition = { phase: 'study', stage: 'hand', overlay: null }

export const START_POSITION: SessionPosition = { phase: 'study', stage: 'loading', overlay: null }

export function positionOn(
  position: SessionPosition,
  { session }: Pick<SliceInput, 'session'>,
  handoff: Handoff = IDLE
): SessionPosition {
  if (handoff.phase === 'flinging' && isStudyingStage(position)) return position

  const state = lifecycleOf(session)

  if (state === 'summary') return summaryOn(position, session)
  if (state === 'loading' && isRestoring(session)) return studyPosition('resuming', null)

  return studyOn(position, session, state)
}

function studyOn(
  position: SessionPosition,
  session: StudySession,
  state: Exclude<SessionState, 'summary'>
): SessionPosition {
  if (state === 'cover' && isHand(position)) return position

  const overlay = position.phase === 'study' ? position.overlay : null
  const active_card_id = activeCardOf(session)?.id
  const live = liveStudyOverlay(overlay, active_card_id)

  return studyPosition(state, live)
}

export function positionAfter(position: SessionPosition, step: PositionStep): SessionPosition {
  if ('view' in step) return withView(position, step.view)
  if ('hand' in step) return step.hand ? dealtFrom(position) : undealtFrom(position)
  if (position.phase !== 'study' || position.stage === 'hand') return position

  return studyPosition(position.stage, step.overlay)
}

function dealtFrom(position: SessionPosition): SessionPosition {
  return isBareCover(position) ? HAND_POSITION : position
}

function undealtFrom(position: SessionPosition): SessionPosition {
  return isHand(position) ? studyPosition('cover', null) : position
}

function withView(position: SessionPosition, view: SummaryView): SessionPosition {
  if (position.phase !== 'summary') return position

  return { phase: 'summary', view }
}

function studyPosition(
  state: Exclude<SessionState, 'summary'> | 'resuming',
  overlay: StudyOverlay | null
): SessionPosition {
  if (state === 'studying') return { phase: 'study', stage: state, overlay }

  return { phase: 'study', stage: state, overlay: overlay?.kind === 'settings' ? SETTINGS : null }
}

function summaryOn(position: SessionPosition, session: StudySession): SessionPosition {
  if (position.phase !== 'summary') return { phase: 'summary', view: PAYOUT_VIEW }

  const view = categoryViewOf(position)

  if (!view) return position

  const reconciled = categoryViewOn(view, { session })

  if (!reconciled) return { phase: 'summary', view: STATS_VIEW }
  if (reconciled === view) return position

  return withView(position, reconciled)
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
  if (position.stage === 'hand') return { hand: false }
  if (position.overlay?.kind !== 'settings') return { leave: true }

  const resume_edit = 'resume_edit' in position.overlay ? position.overlay.resume_edit : undefined
  return { overlay: resume_edit === undefined ? null : { kind: 'edit', card_id: resume_edit } }
}

function backFromView(view: SummaryView): NavStep {
  if (view.kind === 'payout') return { leave: true }
  if (view.kind === 'stats') return { view: PAYOUT_VIEW }

  const browsing = stopEditing(view)

  if (browsing !== view) return { view: browsing }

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
  if (position.stage === 'resuming' || position.stage === 'hand') return null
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

  const view = categoryViewOf(position)

  if (!view) return null

  const browsing = stopEditing(view)

  if (browsing === view) return null

  return { view: browsing }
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

  const view = openCategoryView(session, category)

  return view ? { view } : null
}

export function closeCategoryFrom(position: SessionPosition): NavStep | null {
  if (!categoryViewOf(position)) return null

  return { view: STATS_VIEW }
}

export function categoryStepFrom(
  position: SessionPosition,
  session: StudySession,
  action: CategoryAction
): Step<SessionPosition, SfxEffect> {
  const view = categoryViewOf(position)

  if (!view) return { state: position, effects: NO_EFFECTS }

  const step = categoryStep(view, session, action)

  if (step.state === view) return { state: position, effects: NO_EFFECTS }

  return { state: withView(position, step.state), effects: step.effects }
}

function isStudyingStage(position: SessionPosition): boolean {
  return position.phase === 'study' && position.stage === 'studying'
}

function isBareCover(position: SessionPosition): boolean {
  return position.phase === 'study' && position.stage === 'cover' && position.overlay === null
}

function isHand(position: SessionPosition): boolean {
  return position.phase === 'study' && position.stage === 'hand'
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
