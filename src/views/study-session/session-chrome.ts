import { modeKindOf, type CategoryMode } from './category-view'
import { categoryViewOf, type SessionPosition } from './session-position'
import type { SummaryCategory } from './session-summary/aggregate'

export type SessionPageName =
  | 'round'
  | 'hand'
  | 'settings'
  | 'studying'
  | 'payout'
  | 'stats'
  | 'summary-category'

export type SessionToolbarVariant =
  | 'deal'
  | 'begin'
  | 'rating'
  | 'edit'
  | 'settings-reset'
  | 'summary-edit'
  | 'bulk'
  | 'category-close'
  | 'summary-close'

export type SessionNavMode = 'close' | 'menu' | 'back'

type StudyPosition = Extract<SessionPosition, { phase: 'study' }>

type SummaryPosition = Extract<SessionPosition, { phase: 'summary' }>

export function openCategoryOf(position: SessionPosition): SummaryCategory | null {
  return categoryViewOf(position)?.category ?? null
}

export function isPouchOpen(position: SessionPosition): boolean {
  if (position.phase !== 'study' || position.stage !== 'hand') return false

  return position.overlay?.kind === 'pouch'
}

export function categoryModeOf(position: SessionPosition): CategoryMode['kind'] | null {
  const view = categoryViewOf(position)

  return modeKindOf(view)
}

export function pageFor(position: SessionPosition): SessionPageName {
  if (position.phase === 'study') {
    if (position.overlay?.kind === 'settings') return 'settings'
    if (position.stage === 'hand') return 'hand'

    return position.stage === 'loading' || position.stage === 'cover' ? 'round' : 'studying'
  }

  if (position.view.kind === 'category') return 'summary-category'

  return position.view.kind
}

export function navModeFor(position: SessionPosition): SessionNavMode {
  if (position.phase === 'summary') return position.view.kind === 'payout' ? 'close' : 'back'
  if (position.overlay?.kind === 'settings') return 'back'
  if (position.stage === 'hand') return 'back'

  return position.stage === 'studying' ? 'menu' : 'close'
}

export function toolbarVariantFor(position: SessionPosition): SessionToolbarVariant {
  if (position.phase === 'study') return studyToolbarVariantFor(position)

  return summaryToolbarVariantFor(position)
}

function studyToolbarVariantFor(position: StudyPosition): SessionToolbarVariant {
  if (position.overlay?.kind === 'settings') return 'settings-reset'
  if (position.overlay?.kind === 'edit') return 'edit'
  if (position.stage === 'hand') return 'begin'

  return position.stage === 'loading' || position.stage === 'cover' ? 'deal' : 'rating'
}

function summaryToolbarVariantFor(position: SummaryPosition): SessionToolbarVariant {
  const mode = categoryModeOf(position)

  if (mode === 'editing') return 'summary-edit'
  if (mode === 'selecting') return 'bulk'
  if (mode === 'browsing') return 'category-close'

  return position.view.kind === 'stats' ? 'summary-close' : 'rating'
}
