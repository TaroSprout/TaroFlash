import {
  computed,
  inject,
  provide,
  toValue,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref
} from 'vue'
import { emitSfx } from '@/sfx/bus'
import { useCardSelection } from '@/composables/card'
import { useSummaryCardEdit } from './summary-card-edit'
import { useSummaryCardActions } from './summary-card-actions'
import { aggregateSession, type SummaryCategory } from '../session-summary/aggregate'
import type { StudyCard } from './session-engine'
import type { CardReviewResult } from '@type/study-session'

type UseSummarySelectionOptions = {
  cards: Ref<StudyCard[]>
  results: Ref<CardReviewResult[]>
  category: MaybeRefOrGetter<SummaryCategory | null>
  is_selecting: MaybeRefOrGetter<boolean>
  editing_card_id: MaybeRefOrGetter<number | null>
  thresholdFor: (deck_id?: number) => number
  updateCard: (card_id: number, values: Partial<Card>) => void
  dropCard: (card_id: number) => void
  openCategory: (category: SummaryCategory) => void
  enterSelection: () => void
  exitSelection: () => void
  closeCategory: () => void
}

export type SummarySelection = ReturnType<typeof useSummarySelection>

const SummarySelectionKey: InjectionKey<SummarySelection> = Symbol('study-session.summary')

/**
 * Multi-select + per-card destructive actions for a session-summary category
 * page. A session mixes decks, and a category page is a small, already-loaded
 * slice of it — unlike the deck grid this stays deck-agnostic and works off
 * an in-memory list, so it can't reuse
 * `useCardListController`/`useCardActions`/`useBulkActions`, which are
 * single-deck and paginated-query-bound.
 */
export function useSummarySelection({
  cards,
  results,
  category,
  is_selecting,
  editing_card_id,
  thresholdFor,
  updateCard,
  dropCard,
  openCategory,
  enterSelection,
  exitSelection,
  closeCategory
}: UseSummarySelectionOptions) {
  /**
   * The cards on the currently open category page, resolved from the same
   * session card list the page itself reads — so a delete/move here disappears
   * there too, no separate refetch.
   */
  const category_cards = computed<StudyCard[]>(() => {
    const cat = toValue(category)

    return cat ? cardsIn(cat) : []
  })

  const selection = useCardSelection(() => category_cards.value.length)
  const edit = useSummaryCardEdit(cards, editing_card_id, updateCard)

  function cardsIn(cat: SummaryCategory): StudyCard[] {
    const summary = aggregateSession(results.value, thresholdFor)
    const group_results =
      cat === 'correct' ? [...summary.groups.correct, ...summary.incorrect] : summary.groups[cat]

    const by_id = new Map(cards.value.map((card) => [card.id, card]))
    return group_results.flatMap((result) => {
      const card = by_id.get(result.card_id)
      return card ? [card] : []
    })
  }

  function onOpenCategory(next: SummaryCategory) {
    if (cardsIn(next).length === 0) return

    openCategory(next)
  }

  function onRemoved(card_id: number) {
    selection.deselectCard(card_id)
    dropCard(card_id)

    if (toValue(category) && category_cards.value.length === 0) closeCategory()
  }

  const { deleteCards, moveCards } = useSummaryCardActions({ onRemoved })

  /** Positive select-all: every currently loaded card id — no except_ids concept. */
  function selectAll() {
    selection.selected_card_ids.value = category_cards.value.map((card) => card.id)
  }

  function selectedCards(): StudyCard[] {
    return selection.filterSelected(category_cards.value) as StudyCard[]
  }

  /**
   * Toggle-select `id` (when given) and enter selection mode; plays the
   * standard select sfx. The single seam for every selection entry point —
   * the card tap and the item-options "select" action — mirrors deck-view's
   * `actions.ts` `onSelectCard`.
   */
  function onSelectCard(id?: number) {
    startSelecting()
    if (id !== undefined) selection.toggleSelectCard(id)
    emitSfx('ui.select')
  }

  function startSelecting() {
    if (toValue(is_selecting)) return

    selection.clearSelectedCards()
    enterSelection()
  }

  function toggleSelecting() {
    if (toValue(is_selecting)) {
      emitSfx('ui.deselect')
      exitSelection()
    } else {
      emitSfx('ui.select')
      startSelecting()
    }
  }

  async function onDeleteSelected() {
    await deleteCards(selectedCards())
  }

  async function onMoveSelected() {
    await moveCards(selectedCards())
  }

  async function onDeleteCard(card_id: number) {
    const card = category_cards.value.find((c) => c.id === card_id)
    if (card) await deleteCards([card])
  }

  async function onMoveCard(card_id: number) {
    const card = category_cards.value.find((c) => c.id === card_id)
    if (card) await moveCards([card])
  }

  return {
    category_cards,
    selection,
    editing_card: edit.editing_card,
    edit_saving: edit.saving,
    onEditUpdate: edit.update,
    registerEditor: edit.registerEditor,
    unregisterEditor: edit.unregisterEditor,
    flipEditor: edit.flipEditor,
    selectAll,
    onDeleteSelected,
    onMoveSelected,
    onDeleteCard,
    onMoveCard,
    onSelectCard,
    onOpenCategory,
    toggleSelecting
  }
}

export function provideSummarySelection(summary: SummarySelection) {
  provide(SummarySelectionKey, summary)
}

export function useInjectedSummarySelection(): SummarySelection {
  const summary = inject(SummarySelectionKey)

  if (!summary) throw new Error('No SummarySelection provided above this component')

  return summary
}
