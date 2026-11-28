import { toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { emitSfx } from '@/sfx/bus'
import { useCardSelection } from '@/composables/card'
import type { StudyCard } from '../session-progress'

type UseSummarySelectModeOptions = {
  category_cards: Readonly<Ref<StudyCard[]>>
  is_selecting: MaybeRefOrGetter<boolean>
  enterSelection: () => void
  exitSelection: () => void
}

export function useSummarySelectMode({
  category_cards,
  is_selecting,
  enterSelection,
  exitSelection
}: UseSummarySelectModeOptions) {
  const selection = useCardSelection(() => category_cards.value.length)

  function selectAll() {
    selection.selected_card_ids.value = category_cards.value.map((card) => card.id)
  }

  function selectedCards(): StudyCard[] {
    return selection.filterSelected(category_cards.value) as StudyCard[]
  }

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

  return { selection, selectAll, selectedCards, onSelectCard, toggleSelecting }
}
