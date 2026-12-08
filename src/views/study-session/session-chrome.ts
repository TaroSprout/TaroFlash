import { modeKindOf, type CategoryMode } from './category-view'
import { categoryViewOf, editCardOf, type SessionPosition } from './session-position'
import type { SummaryCategory } from './session-summary/aggregate'

export type SessionPageName =
  | 'round'
  | 'settings'
  | 'studying'
  | 'payout'
  | 'stats'
  | 'summary-category'

export type SessionToolbarVariant =
  | 'rating'
  | 'edit'
  | 'settings-reset'
  | 'summary-edit'
  | 'bulk'
  | 'category-close'
  | 'summary-close'

export type SessionNavMode = 'close' | 'menu' | 'back'

export function openCategoryOf(position: SessionPosition): SummaryCategory | null {
  return categoryViewOf(position)?.category ?? null
}

export function categoryModeOf(position: SessionPosition): CategoryMode['kind'] | null {
  const view = categoryViewOf(position)

  return modeKindOf(view)
}

export function pageFor(position: SessionPosition): SessionPageName {
  if (position.phase === 'study') {
    if (position.overlay?.kind === 'settings') return 'settings'

    return position.stage === 'loading' || position.stage === 'cover' ? 'round' : 'studying'
  }

  if (position.view.kind === 'category') return 'summary-category'

  return position.view.kind
}

export function navModeFor(position: SessionPosition): SessionNavMode {
  if (position.phase === 'summary') return position.view.kind === 'payout' ? 'close' : 'back'
  if (position.overlay?.kind === 'settings') return 'back'

  return position.stage === 'studying' ? 'menu' : 'close'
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
