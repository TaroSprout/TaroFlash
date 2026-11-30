import { toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { useSummaryCardEdit } from './summary-card-edit'
import { faceValues, type CardFace, type SessionCardWrites } from './session-card-writes'
import type { StudyCard } from '../session-progress'

type UseSummarySelectionOptions = {
  cards: Ref<StudyCard[]>
  category_cards: Ref<StudyCard[]>
  selected_ids: MaybeRefOrGetter<readonly number[]>
  editing_card_id: MaybeRefOrGetter<number | null>
  writes: SessionCardWrites
}

export type SummarySelection = ReturnType<typeof useSummarySelection>

export function useSummarySelection({
  cards,
  category_cards,
  selected_ids,
  editing_card_id,
  writes
}: UseSummarySelectionOptions) {
  const edit = useSummaryCardEdit(cards, editing_card_id)

  function onEditUpdate(side: CardFace, text: string) {
    const card = edit.editing_card.value

    if (!card) return

    const values = faceValues(side, text)

    writes.save(card, values)
  }

  function selectedCards(): StudyCard[] {
    const selected = new Set(toValue(selected_ids))

    return category_cards.value.filter((card) => selected.has(card.id))
  }

  function categoryCard(card_id: number): StudyCard[] {
    return category_cards.value.filter((card) => card.id === card_id)
  }

  function onDeleteSelected() {
    const target = selectedCards()

    return writes.remove(target)
  }

  function onMoveSelected() {
    const target = selectedCards()

    return writes.move(target)
  }

  function onDeleteCard(card_id: number) {
    const target = categoryCard(card_id)

    return writes.remove(target)
  }

  function onMoveCard(card_id: number) {
    const target = categoryCard(card_id)

    return writes.move(target)
  }

  return {
    editing_card: edit.editing_card,
    onEditUpdate,
    registerEditor: edit.registerEditor,
    unregisterEditor: edit.unregisterEditor,
    flipEditor: edit.flipEditor,
    onDeleteSelected,
    onMoveSelected,
    onDeleteCard,
    onMoveCard
  }
}
