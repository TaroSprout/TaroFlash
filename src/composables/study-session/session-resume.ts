import { onMounted } from 'vue'
import { openModal } from '@/overlay'
import { readPersistedSession } from './session-persistence'

export function useResumeStudySession() {
  onMounted(() => {
    const persisted = readPersistedSession()

    if (!persisted?.deck_ids.length) return

    openModal('study-session', { deck_ids: persisted.deck_ids })
  })
}
