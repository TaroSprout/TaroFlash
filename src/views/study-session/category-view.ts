import { flipSfx } from './card-flip'
import { indexDecks } from './deck-index'
import { cardsOf, decksOf, recordOf, resultsOf, type StudyCard } from './session-progress'
import type { FaceSide } from './session-record-types'
import { cardsInCategory, type SummaryCategory } from './session-summary/aggregate'
import type { StudySession } from './session-types'
import { NO_EFFECTS, type SfxEffect, type SliceInput, type Step } from './session-effects'
import type { SfxRole } from '@/sfx/roles'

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

export type CategoryIntent =
  | { kind: 'select-card'; card_id: number }
  | { kind: 'toggle-selecting' }
  | { kind: 'toggle-select-all' }
  | { kind: 'summary-edit'; card_id: number }

export type CategoryAction = CategoryIntent | { kind: 'flip-editor' }

const CATEGORY_KINDS = new Set<string>([
  'select-card',
  'toggle-selecting',
  'toggle-select-all',
  'summary-edit'
])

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

export function isCategoryIntent(intent: { kind: string }): intent is CategoryIntent {
  return CATEGORY_KINDS.has(intent.kind)
}

export function categoryStep(
  view: CategoryView,
  session: StudySession,
  action: CategoryAction
): Step<CategoryView, SfxEffect> {
  const next = categoryAfter(view, session, action)

  if (next === view) return { state: view, effects: NO_EFFECTS }

  return { state: next, effects: sfxOf(view, action) }
}

export function stopEditing(view: CategoryView): CategoryView {
  if (view.mode.kind !== 'editing') return view

  return withMode(view, BROWSING)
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

function categoryAfter(
  view: CategoryView,
  session: StudySession,
  action: CategoryAction
): CategoryView {
  if (action.kind === 'select-card') return selectCard(view, action.card_id)
  if (action.kind === 'toggle-selecting') return toggleSelecting(view)
  if (action.kind === 'flip-editor') return flipEditor(view)
  if (action.kind === 'summary-edit') return editCard(view, action.card_id)

  const cards = categoryCardsOf(session, view.category)
  const card_ids = cards.map((card) => card.id)

  return selectAll(view, card_ids)
}

function selectCard(view: CategoryView, card_id: number): CategoryView {
  if (view.mode.kind === 'browsing') return withSelection(view, [card_id])
  if (view.mode.kind !== 'selecting') return view

  const { selected } = view.mode
  const next = selected.includes(card_id)
    ? selected.filter((id) => id !== card_id)
    : [...selected, card_id]

  return withSelection(view, next)
}

function toggleSelecting(view: CategoryView): CategoryView {
  if (view.mode.kind === 'selecting') return withMode(view, BROWSING)
  if (view.mode.kind !== 'browsing') return view

  return withSelection(view, NO_SELECTION)
}

function selectAll(view: CategoryView, card_ids: readonly number[]): CategoryView {
  if (view.mode.kind !== 'selecting') return view

  const all_selected = isAllSelected(view.mode.selected, card_ids)

  return withSelection(view, all_selected ? NO_SELECTION : card_ids)
}

function editCard(view: CategoryView, card_id: number): CategoryView {
  if (view.mode.kind !== 'browsing') return view

  return withMode(view, { kind: 'editing', card_id, side: 'front' })
}

function flipEditor(view: CategoryView): CategoryView {
  if (view.mode.kind !== 'editing') return view

  const side: FaceSide = view.mode.side === 'front' ? 'back' : 'front'

  return withMode(view, { ...view.mode, side })
}

function sfxOf(view: CategoryView, action: CategoryAction): readonly SfxEffect[] {
  if (action.kind === 'summary-edit') return NO_EFFECTS
  if (action.kind === 'flip-editor') {
    const at_front = view.mode.kind === 'editing' && view.mode.side === 'front'

    return [flipSfx(at_front)]
  }

  return [{ kind: 'sfx', id: selectionSfxOf(view, action) }]
}

function selectionSfxOf(view: CategoryView, intent: CategoryIntent): SfxRole {
  const leaving = view.mode.kind === 'selecting'

  return intent.kind === 'toggle-selecting' && leaving ? 'ui.deselect' : 'ui.select'
}

function withMode(view: CategoryView, mode: CategoryMode): CategoryView {
  return { ...view, mode }
}

function withSelection(view: CategoryView, selected: readonly number[]): CategoryView {
  return withMode(view, { kind: 'selecting', selected })
}

function isAllSelected(selected: readonly number[], card_ids: readonly number[]): boolean {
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
