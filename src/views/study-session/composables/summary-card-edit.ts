import { computed, ref, shallowRef, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { useCardMutations } from '@/composables/card'
import { useNoticeStore } from '@/stores/notice-store'
import type { StudyCard } from '../session-progress'
import type { SessionEvent } from '../study-session'

export type SummaryEditorHandle = {
  flip: () => void
}

export function useSummaryCardEdit(
  cards: Ref<StudyCard[]>,
  editing_card_id: MaybeRefOrGetter<number | null>,
  dispatch: (event: SessionEvent) => void
) {
  const notice = useNoticeStore()
  const saving = ref(false)
  const editor_handle = shallowRef<SummaryEditorHandle | null>(null)

  const editing_card = computed(() => {
    const id = toValue(editing_card_id)

    return cards.value.find((c) => c.id === id)
  })

  const mutations = useCardMutations(() => editing_card.value?.deck_id)

  async function update(side: 'front' | 'back', text: string) {
    const card = editing_card.value

    if (!card) return

    saving.value = true
    const values = { [`${side}_text`]: text }
    try {
      await mutations.saveCard(card, values)
      dispatch({ type: 'card-edited', card_id: card.id, values })
    } catch {
      notice.error('toast.error.card-save-failed')
    } finally {
      saving.value = false
    }
  }

  function registerEditor(handle: SummaryEditorHandle) {
    editor_handle.value = handle
  }

  function unregisterEditor(handle: SummaryEditorHandle) {
    if (editor_handle.value === handle) editor_handle.value = null
  }

  function flipEditor() {
    editor_handle.value?.flip()
  }

  return { editing_card, saving, update, registerEditor, unregisterEditor, flipEditor }
}
