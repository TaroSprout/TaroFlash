import type { SessionState } from './composables/session-engine'
import type { SummaryCategory } from './session-summary/aggregate'

export type SessionPageName = 'settings' | 'studying' | 'payout' | 'stats' | 'summary-category'

export type SessionToolbarVariant =
  | 'rating'
  | 'edit'
  | 'settings-reset'
  | 'summary-edit'
  | 'bulk'
  | 'category-close'
  | 'summary-close'

export type SessionNavMode = 'close' | 'stop' | 'back'

export type StudyOverlay =
  | { kind: 'settings'; resume_edit?: number }
  | { kind: 'edit'; card_id: number }

export type CategoryMode =
  | { kind: 'browsing' }
  | { kind: 'selecting' }
  | { kind: 'editing'; card_id: number }

export type SummaryView =
  | { kind: 'payout' }
  | { kind: 'stats' }
  | { kind: 'category'; category: SummaryCategory; mode: CategoryMode }

export type SessionPosition =
  | { phase: 'study'; stage: 'loading' | 'cover'; overlay: { kind: 'settings' } | null }
  | { phase: 'study'; stage: 'studying'; overlay: StudyOverlay | null }
  | { phase: 'summary'; view: SummaryView }

export type NavStep =
  | { overlay: StudyOverlay | null }
  | { view: SummaryView }
  | { leave: true }
  | { exit: true }

type CategoryView = Extract<SummaryView, { kind: 'category' }>

export const PAYOUT_VIEW: SummaryView = { kind: 'payout' }

const STATS_VIEW: SummaryView = { kind: 'stats' }
const BROWSING: CategoryMode = { kind: 'browsing' }
const SELECTING: CategoryMode = { kind: 'selecting' }

export function composePosition(
  state: SessionState,
  overlay: StudyOverlay | null,
  view: SummaryView,
  active_card_id: number | undefined
): SessionPosition {
  if (state === 'summary') return { phase: 'summary', view }

  if (state === 'studying') {
    const live = liveStudyOverlay(overlay, active_card_id)

    return { phase: 'study', stage: 'studying', overlay: live }
  }

  const settings = overlay?.kind === 'settings' ? { kind: 'settings' as const } : null

  return { phase: 'study', stage: state, overlay: settings }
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

export function categoryFrom(position: SessionPosition, category: SummaryCategory): NavStep | null {
  if (position.phase !== 'summary' || position.view.kind !== 'stats') return null

  return { view: { kind: 'category', category, mode: BROWSING } }
}

export function closeCategoryFrom(position: SessionPosition): NavStep | null {
  if (!categoryViewOf(position)) return null

  return { view: STATS_VIEW }
}

export function selectingFrom(position: SessionPosition): NavStep | null {
  const category = categoryViewOf(position)

  if (category?.mode.kind !== 'browsing') return null

  return { view: { ...category, mode: SELECTING } }
}

export function browsingFrom(position: SessionPosition): NavStep | null {
  const category = categoryViewOf(position)

  if (category?.mode.kind !== 'selecting') return null

  return { view: { ...category, mode: BROWSING } }
}

export function summaryEditFrom(position: SessionPosition, card_id: number): NavStep | null {
  const category = categoryViewOf(position)

  if (category?.mode.kind !== 'browsing') return null

  return { view: { ...category, mode: { kind: 'editing', card_id } } }
}

export function isBareStudying(position: SessionPosition): boolean {
  return position.phase === 'study' && position.stage === 'studying' && position.overlay === null
}

export function editCardOf(position: SessionPosition): number | undefined {
  if (position.phase !== 'study' || position.overlay?.kind !== 'edit') return undefined

  return position.overlay.card_id
}

function categoryViewOf(position: SessionPosition): CategoryView | null {
  if (position.phase !== 'summary' || position.view.kind !== 'category') return null

  return position.view
}

export function openCategoryOf(position: SessionPosition): SummaryCategory | null {
  return categoryViewOf(position)?.category ?? null
}

export function categoryModeOf(position: SessionPosition): CategoryMode['kind'] | null {
  return categoryViewOf(position)?.mode.kind ?? null
}

export function summaryEditCardOf(position: SessionPosition): number | null {
  const mode = categoryViewOf(position)?.mode

  return mode?.kind === 'editing' ? mode.card_id : null
}

export function pageFor(position: SessionPosition): SessionPageName {
  if (position.phase === 'study') {
    return position.overlay?.kind === 'settings' ? 'settings' : 'studying'
  }

  if (position.view.kind === 'category') return 'summary-category'

  return position.view.kind
}

export function navModeFor(position: SessionPosition): SessionNavMode {
  if (position.phase === 'summary') return position.view.kind === 'payout' ? 'close' : 'back'
  if (position.overlay?.kind === 'settings') return 'back'

  return position.stage === 'studying' ? 'stop' : 'close'
}

export function toolbarVariantFor(position: SessionPosition): SessionToolbarVariant {
  if (position.phase === 'study' && position.overlay?.kind === 'settings') return 'settings-reset'
  if (editCardOf(position) !== undefined) return 'edit'

  const mode = categoryModeOf(position)

  if (mode === 'editing') return 'summary-edit'
  if (mode === 'selecting') return 'bulk'
  if (mode === 'browsing') return 'category-close'
  if (position.phase === 'summary' && position.view.kind === 'stats') return 'summary-close'

  return 'rating'
}
