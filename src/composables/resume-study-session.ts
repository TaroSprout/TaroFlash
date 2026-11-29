import { onMounted } from 'vue'
import { openModal } from '@/overlay'
import { readResumableDeckIds } from '@/composables/study-session'

export function useResumeStudySession() {
  onMounted(() => {
    const deck_ids = readResumableDeckIds()

    if (!deck_ids?.length) return

    openModal('study-session', { deck_ids })
  })
}
