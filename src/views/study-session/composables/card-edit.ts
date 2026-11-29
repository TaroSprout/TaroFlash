import { ref, type MaybeRefOrGetter, type Ref } from 'vue'
import { useCardMutations } from '@/composables/card'
import { useNoticeStore } from '@/stores/notice-store'
import type { StudyCard } from '../session-progress'
import type { SessionEvent } from '../study-session'

export function useCardEdit(
  active_card: Ref<StudyCard | undefined>,
  deck_id: MaybeRefOrGetter<number | undefined>,
  dispatch: (event: SessionEvent) => void
) {
  const notice = useNoticeStore()
  const saving = ref(false)
  const mutations = useCardMutations(deck_id)

  async function update(side: 'front' | 'back', text: string) {
    const card = active_card.value

    if (!card?.id) return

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

  return { saving, update }
}
