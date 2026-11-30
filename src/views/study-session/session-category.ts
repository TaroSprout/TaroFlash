import { indexDecks } from './deck-index'
import { cardsOf, decksOf, recordOf, resultsOf, type StudyCard } from './session-progress'
import type { FaceSide } from './session-record-types'
import { cardsInCategory, type SummaryCategory } from './session-summary/aggregate'
import type { StudySession } from './session-types'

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
  const card_ids = category_cards.map((card) => card.id)
  const selected_ids = view?.mode.kind === 'selecting' ? view.mode.selected : NO_SELECTION

  return {
    category_cards,
    selected_ids,
    selected_count: selected_ids.length,
    all_selected: isAllSelected(selected_ids, card_ids)
  }
}

export function isAllSelected(selected: readonly number[], card_ids: readonly number[]): boolean {
  return card_ids.length > 0 && card_ids.every((id) => selected.includes(id))
}
