import { indexDecks } from './deck-index'
import { cardsOf, decksOf, recordOf, resultsOf, type StudyCard } from './session-progress'
import type { FaceSide } from './session-record-types'
import { cardsInCategory, type SummaryCategory } from './session-summary/aggregate'
import type { StudySession } from './session-types'
import type { SliceInput } from './session-effects'

export type CategoryMode =
  | { kind: 'browsing' }
  | { kind: 'selecting'; selected: readonly number[] }
  | { kind: 'editing'; card_id: number; side: FaceSide }

export type CategoryView = { kind: 'category'; category: SummaryCategory; mode: CategoryMode }

export type CategorySelection = {
  category_cards: StudyCard[]
  selected_ids: readonly number[]
  selected_count: number
  all_selected: boolean
}

export type SummaryEditor = {
  summary_editing_card: StudyCard | undefined
  summary_editor_side: FaceSide
}

export type CategoryTarget = { kind: 'selected' } | { kind: 'card'; card_id: number }

const BROWSING: CategoryMode = { kind: 'browsing' }
const NO_SELECTION: readonly number[] = []

export function categoryCardsOf(session: StudySession, category: SummaryCategory): StudyCard[] {
  const record = recordOf(session)

  if (!record) return []

  const results = resultsOf(record)
  const decks = decksOf(session)
  const { thresholdFor } = indexDecks(decks)
  const cards = cardsOf(session)

  return cardsInCategory(cards, results, category, thresholdFor)
}

export function openCategoryView(
  session: StudySession,
  category: SummaryCategory
): CategoryView | null {
  if (categoryCardsOf(session, category).length === 0) return null

  return { kind: 'category', category, mode: BROWSING }
}

export function categoryViewOn(
  view: CategoryView,
  { session }: Pick<SliceInput, 'session'>
): CategoryView | null {
  const cards = categoryCardsOf(session, view.category)

  if (cards.length === 0) return null

  const mode = pruneSelection(view.mode, cards)

  if (mode === view.mode) return view

  return { ...view, mode }
}

export function categorySelectionOf(
  session: StudySession,
  view: CategoryView | null
): CategorySelection {
  const category_cards = view ? categoryCardsOf(session, view.category) : []
  const card_ids = category_cards.map((card) => card.id)
  const selected_ids = view?.mode.kind === 'selecting' ? view.mode.selected : NO_SELECTION

  return {
    category_cards,
    selected_ids,
    selected_count: selected_ids.length,
    all_selected: isAllSelected(selected_ids, card_ids)
  }
}

export function summaryEditorOf(session: StudySession, view: CategoryView | null): SummaryEditor {
  const mode = view?.mode

  if (mode?.kind !== 'editing') {
    return { summary_editing_card: undefined, summary_editor_side: 'front' }
  }

  const summary_editing_card = cardsOf(session).find((card) => card.id === mode.card_id)

  return { summary_editing_card, summary_editor_side: mode.side }
}

export function modeKindOf(view: CategoryView | null): CategoryMode['kind'] | null {
  return view?.mode.kind ?? null
}

export function categoryTargetCardsOf(
  session: StudySession,
  view: CategoryView | null,
  target: CategoryTarget
): StudyCard[] {
  const { category_cards, selected_ids } = categorySelectionOf(session, view)

  if (target.kind === 'card') return category_cards.filter((card) => card.id === target.card_id)

  return category_cards.filter((card) => selected_ids.includes(card.id))
}

export function isAllSelected(selected: readonly number[], card_ids: readonly number[]): boolean {
  return card_ids.length > 0 && card_ids.every((id) => selected.includes(id))
}

function pruneSelection(mode: CategoryMode, cards: readonly StudyCard[]): CategoryMode {
  if (mode.kind !== 'selecting') return mode

  const card_ids = cards.map((card) => card.id)
  const remaining = new Set(card_ids)
  const selected = mode.selected.filter((id) => remaining.has(id))

  if (selected.length === mode.selected.length) return mode

  return { kind: 'selecting', selected }
}
