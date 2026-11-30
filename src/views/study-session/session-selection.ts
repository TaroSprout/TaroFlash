import type { SfxRole } from '@/sfx/roles'
import { categoryCardsOf } from './session-category'
import {
  categoryViewOf,
  positionAfter,
  selectAllFrom,
  selectCardFrom,
  toggleSelectingFrom,
  type ViewStep
} from './session-position'
import type { PresentEffect, PresentState, Presented, SessionIntent } from './session-presenter'

export type SelectionIntent =
  | { kind: 'select-card'; card_id: number }
  | { kind: 'toggle-selecting' }
  | { kind: 'toggle-select-all' }

const NO_EFFECTS: readonly PresentEffect[] = []

const SELECTION_KINDS = new Set<string>(['select-card', 'toggle-selecting', 'toggle-select-all'])

export function isSelectionIntent(intent: SessionIntent): intent is SelectionIntent {
  return SELECTION_KINDS.has(intent.kind)
}

export function selectionStep(state: PresentState, intent: SelectionIntent): Presented {
  const step = selectionStepFor(state, intent)

  if (!step) return { state, effects: NO_EFFECTS }

  const sfx: PresentEffect = { kind: 'sfx', id: selectionSfx(state, intent) }
  const position = positionAfter(state.position, step)

  return { state: { ...state, position }, effects: [sfx] }
}

function selectionStepFor(state: PresentState, intent: SelectionIntent): ViewStep | null {
  if (intent.kind === 'select-card') return selectCardFrom(state.position, intent.card_id)
  if (intent.kind === 'toggle-selecting') return toggleSelectingFrom(state.position)

  return selectAllStep(state)
}

function selectAllStep(state: PresentState): ViewStep | null {
  const category = categoryViewOf(state.position)
  const cards = category ? categoryCardsOf(state.session, category.category) : []
  const card_ids = cards.map((card) => card.id)

  return selectAllFrom(state.position, card_ids)
}

function selectionSfx(state: PresentState, intent: SelectionIntent): SfxRole {
  const leaving = categoryViewOf(state.position)?.mode.kind === 'selecting'

  return intent.kind === 'toggle-selecting' && leaving ? 'ui.deselect' : 'ui.select'
}
