import { computed, shallowRef, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import type { StudyCard } from '../session-progress'

export type SummaryEditorHandle = {
  flip: () => void
}

export function useSummaryCardEdit(
  cards: Ref<StudyCard[]>,
  editing_card_id: MaybeRefOrGetter<number | null>
) {
  const editor_handle = shallowRef<SummaryEditorHandle | null>(null)

  const editing_card = computed(() => {
    const id = toValue(editing_card_id)

    return cards.value.find((c) => c.id === id)
  })

  function registerEditor(handle: SummaryEditorHandle) {
    editor_handle.value = handle
  }

  function unregisterEditor(handle: SummaryEditorHandle) {
    if (editor_handle.value === handle) editor_handle.value = null
  }

  function flipEditor() {
    editor_handle.value?.flip()
  }

  return { editing_card, registerEditor, unregisterEditor, flipEditor }
}
