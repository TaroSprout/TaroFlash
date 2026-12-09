import { categoryViewOf, type SessionPosition } from './session-position'
import type { SummaryCategory } from './session-summary/aggregate'

export function openCategoryOf(position: SessionPosition): SummaryCategory | null {
  return categoryViewOf(position)?.category ?? null
}

export function isPouchOpen(position: SessionPosition): boolean {
  if (position.phase !== 'study' || position.stage !== 'hand') return false

  return position.overlay?.kind === 'pouch'
}
