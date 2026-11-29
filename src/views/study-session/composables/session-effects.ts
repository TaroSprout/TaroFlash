import { useNoticeStore } from '@/stores/notice-store'
import { clearPersistedSession, writeStoredSnapshot } from '@/composables/study-session'
import { useCloseStudySessionMutation, useFlushDeckReviews } from '@/api/reviews'
import { useReviewSaver } from './review-saver'
import type { SessionPorts } from '../session-ports'
import type { AwardEffect } from '../session-rewards'

type SessionPortsDeps = {
  award: (effect: AwardEffect) => void
  exit: () => void
}

export function useSessionPorts({ award, exit }: SessionPortsDeps): SessionPorts {
  const saver = useReviewSaver()
  const flushDeckReviews = useFlushDeckReviews()
  const closeSession = useCloseStudySessionMutation()
  const notices = useSessionNotices()

  async function close(session_id: string) {
    await closeSession.mutateAsync(session_id)
  }

  function after(ms: number, fn: () => void) {
    const timer = setTimeout(fn, ms)

    return () => clearTimeout(timer)
  }

  return {
    api: { saveReview: saver.save, flushDeckReviews, closeSession: close },
    storage: { write: writeStoredSnapshot, clear: clearPersistedSession },
    clock: { after },
    random: { next: () => Math.random() },
    rewards: { award },
    notices,
    host: { exit }
  }
}

function useSessionNotices(): SessionPorts['notices'] {
  const notice = useNoticeStore()

  function loadFailed(retry: () => void) {
    notice.error('study-session.load-error', {
      subMessage: 'study-session.load-error-sub',
      variant: 'panel',
      actions: [{ label: 'notice.retry-label', onClick: retry, closesOnClick: true }]
    })
  }

  function saveFailed() {
    notice.error('study-session.review-save-error', {
      subMessage: 'study-session.review-save-error-sub'
    })
  }

  return { loadFailed, saveFailed }
}
