import { computed, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { useSummaryCardEdit } from './summary-card-edit'
import { faceValues, type CardFace, type SessionCardWrites } from './session-card-writes'
import { useSummarySelectMode } from './summary-select-mode'
import { cardsInCategory, type SummaryCategory } from '../session-summary/aggregate'
import type { StudyCard } from '../session-progress'
import type { CardReviewResult } from '@type/study-session'

type UseSummarySelectionOptions = {
  cards: Ref<StudyCard[]>
  results: Ref<CardReviewResult[]>
  category: MaybeRefOrGetter<SummaryCategory | null>
  is_selecting: MaybeRefOrGetter<boolean>
  editing_card_id: MaybeRefOrGetter<number | null>
  thresholdFor: (deck_id?: number) => number
  writes: SessionCardWrites
  openCategory: (category: SummaryCategory) => void
  enterSelection: () => void
  exitSelection: () => void
}

export type SummarySelection = ReturnType<typeof useSummarySelection>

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
  writes,
  openCategory,
  enterSelection,
  exitSelection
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

  const { selection, selectAll, selectedCards, onSelectCard, toggleSelecting } =
    useSummarySelectMode({ category_cards, is_selecting, enterSelection, exitSelection })
  const edit = useSummaryCardEdit(cards, editing_card_id)

  function cardsIn(cat: SummaryCategory): StudyCard[] {
    return cardsInCategory(cards.value, results.value, cat, thresholdFor)
  }

  function onOpenCategory(next: SummaryCategory) {
    if (cardsIn(next).length === 0) return

    openCategory(next)
  }

  function onEditUpdate(side: CardFace, text: string) {
    const card = edit.editing_card.value

    if (!card) return Promise.resolve()

    const values = faceValues(side, text)

    return writes.save(card, values)
  }

  async function deleteCards(target: StudyCard[]) {
    const removed = await writes.remove(target)

    deselect(removed)
  }

  async function moveCards(target: StudyCard[]) {
    const removed = await writes.move(target)

    deselect(removed)
  }

  function deselect(removed: StudyCard[]) {
    for (const card of removed) selection.deselectCard(card.id)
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
    onEditUpdate,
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
