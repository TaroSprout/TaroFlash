import { onMounted } from 'vue'
import { openModal } from '@/overlay'
import { readResumableDeckIds } from './session-persistence'

export function useResumeStudySession() {
  onMounted(() => {
    const deck_ids = readResumableDeckIds()

    if (!deck_ids?.length) return

    openModal('study-session', { deck_ids })
  })
}
