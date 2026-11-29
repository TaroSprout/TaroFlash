import {
  categoryViewOf,
  editCardOf,
  type CategoryMode,
  type SessionPosition
} from './session-position'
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
