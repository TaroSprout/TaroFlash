import type { SfxRole } from '@/sfx/roles'
import { indexDecks } from './deck-index'
import { cardsOf, decksOf, recordOf, resultsOf, type StudyCard } from './session-progress'
import type { CategoryMode, CategoryView, SessionPosition } from './session-position'
import type { PresentEffect, PresentState, Presented, SessionIntent } from './session-presenter'
import { cardsInCategory, type SummaryCategory } from './session-summary/aggregate'
import type { StudySession } from './study-session'

export type SelectionIntent =
  | { kind: 'select-card'; card_id: number }
  | { kind: 'toggle-selecting' }
  | { kind: 'toggle-select-all' }

export type CategorySelection = {
  category_cards: StudyCard[]
  selected_ids: readonly number[]
  selected_count: number
  all_selected: boolean
}

type ModeStep = { mode: CategoryMode; sfx: SfxRole }

const BROWSING: CategoryMode = { kind: 'browsing' }

const NO_SELECTION: readonly number[] = []

const NO_EFFECTS: readonly PresentEffect[] = []

const SELECTION_KINDS = new Set<string>(['select-card', 'toggle-selecting', 'toggle-select-all'])

export function categoryCardsOf(session: StudySession, category: SummaryCategory): StudyCard[] {
  const record = recordOf(session)

  if (!record) return []

  const results = resultsOf(record)
  const decks = decksOf(session)
  const { thresholdFor } = indexDecks(decks)
  const cards = cardsOf(session)

  return cardsInCategory(cards, results, category, thresholdFor)
}

export function pruneSelection(mode: CategoryMode, cards: readonly StudyCard[]): CategoryMode {
  if (mode.kind !== 'selecting') return mode

  const card_ids = cards.map((card) => card.id)
  const remaining = new Set(card_ids)
  const selected = mode.selected.filter((id) => remaining.has(id))

  if (selected.length === mode.selected.length) return mode

  return { kind: 'selecting', selected }
}

export function categorySelectionOf(
  session: StudySession,
  view: CategoryView | null
): CategorySelection {
  const category_cards = view ? categoryCardsOf(session, view.category) : []
  const selected_ids = view?.mode.kind === 'selecting' ? view.mode.selected : NO_SELECTION

  return {
    category_cards,
    selected_ids,
    selected_count: selected_ids.length,
    all_selected: isAllSelected(selected_ids, category_cards)
  }
}

export function isSelectionIntent(intent: SessionIntent): intent is SelectionIntent {
  return SELECTION_KINDS.has(intent.kind)
}

export function selectionStep(
  state: PresentState,
  view: CategoryView | null,
  intent: SelectionIntent
): Presented {
  const step = view ? modeStepFor(state.session, view, intent) : null

  if (!view || !step) return { state, effects: NO_EFFECTS }

  const position: SessionPosition = { phase: 'summary', view: { ...view, mode: step.mode } }
  const sfx: PresentEffect = { kind: 'sfx', id: step.sfx }

  return { state: { ...state, position }, effects: [sfx] }
}

function modeStepFor(
  session: StudySession,
  view: CategoryView,
  intent: SelectionIntent
): ModeStep | null {
  if (intent.kind === 'select-card') return selectCardStep(view.mode, intent.card_id)
  if (intent.kind === 'toggle-selecting') return toggleSelectingStep(view.mode)

  const cards = categoryCardsOf(session, view.category)

  return toggleSelectAllStep(view.mode, cards)
}

function selectCardStep(mode: CategoryMode, card_id: number): ModeStep | null {
  if (mode.kind === 'browsing') return { mode: selecting([card_id]), sfx: 'ui.select' }
  if (mode.kind !== 'selecting') return null

  const selected = mode.selected.includes(card_id)
    ? mode.selected.filter((id) => id !== card_id)
    : [...mode.selected, card_id]

  return { mode: selecting(selected), sfx: 'ui.select' }
}

function toggleSelectingStep(mode: CategoryMode): ModeStep | null {
  if (mode.kind === 'selecting') return { mode: BROWSING, sfx: 'ui.deselect' }
  if (mode.kind !== 'browsing') return null

  return { mode: selecting(NO_SELECTION), sfx: 'ui.select' }
}

function toggleSelectAllStep(mode: CategoryMode, cards: readonly StudyCard[]): ModeStep | null {
  if (mode.kind !== 'selecting') return null

  const selected = isAllSelected(mode.selected, cards) ? NO_SELECTION : cards.map((card) => card.id)

  return { mode: selecting(selected), sfx: 'ui.select' }
}

function selecting(selected: readonly number[]): CategoryMode {
  return { kind: 'selecting', selected }
}

function isAllSelected(selected: readonly number[], cards: readonly StudyCard[]): boolean {
  return cards.length > 0 && cards.every((card) => selected.includes(card.id))
}
