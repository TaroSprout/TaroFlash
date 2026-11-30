import type { SfxRole } from '@/sfx/roles'
import { categoryCardsOf } from './session-category'
import {
  categoryViewOf,
  positionAfter,
  selectAllFrom,
  selectCardFrom,
  toggleSelectingFrom,
  type SessionPosition,
  type ViewStep
} from './session-position'
import { NO_EFFECTS, type SfxEffect, type Step } from './presenter-effects'
import type { StudySession } from './session-types'

export type SelectionIntent =
  | { kind: 'select-card'; card_id: number }
  | { kind: 'toggle-selecting' }
  | { kind: 'toggle-select-all' }

const SELECTION_KINDS = new Set<string>(['select-card', 'toggle-selecting', 'toggle-select-all'])

export function isSelectionIntent(intent: { kind: string }): intent is SelectionIntent {
  return SELECTION_KINDS.has(intent.kind)
}

export function selectionStep(
  session: StudySession,
  position: SessionPosition,
  intent: SelectionIntent
): Step<SessionPosition, SfxEffect> {
  const step = selectionStepFor(session, position, intent)

  if (!step) return { state: position, effects: NO_EFFECTS }

  const sfx: SfxEffect = { kind: 'sfx', id: selectionSfx(position, intent) }

  return { state: positionAfter(position, step), effects: [sfx] }
}

function selectionStepFor(
  session: StudySession,
  position: SessionPosition,
  intent: SelectionIntent
): ViewStep | null {
  if (intent.kind === 'select-card') return selectCardFrom(position, intent.card_id)
  if (intent.kind === 'toggle-selecting') return toggleSelectingFrom(position)

  return selectAllStep(session, position)
}

function selectAllStep(session: StudySession, position: SessionPosition): ViewStep | null {
  const category = categoryViewOf(position)
  const cards = category ? categoryCardsOf(session, category.category) : []
  const card_ids = cards.map((card) => card.id)

  return selectAllFrom(position, card_ids)
}

function selectionSfx(position: SessionPosition, intent: SelectionIntent): SfxRole {
  const leaving = categoryViewOf(position)?.mode.kind === 'selecting'

  return intent.kind === 'toggle-selecting' && leaving ? 'ui.deselect' : 'ui.select'
}
