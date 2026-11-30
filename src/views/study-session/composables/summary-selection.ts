import { toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import type { SessionCardWrites } from './session-card-writes'
import type { StudyCard } from '../session-progress'

type UseSummarySelectionOptions = {
  category_cards: Ref<StudyCard[]>
  selected_ids: MaybeRefOrGetter<readonly number[]>
  writes: SessionCardWrites
}

export type SummarySelection = ReturnType<typeof useSummarySelection>

export function useSummarySelection({
  category_cards,
  selected_ids,
  writes
}: UseSummarySelectionOptions) {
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

  return { onDeleteSelected, onMoveSelected, onDeleteCard, onMoveCard }
}
