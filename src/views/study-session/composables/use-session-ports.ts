import { ref } from 'vue'
import {
  useCardsByIdsQuery,
  useDeleteCardsMutation,
  useSaveCardMutation,
  useSessionBootstrapQuery
} from '@/api/cards'
import {
  useCloseStudySessionMutation,
  useFlushDeckReviews,
  useRecordRoundMutation
} from '@/api/reviews'
import {
  clearPersistedSession,
  readStoredSnapshot,
  writeStoredSnapshot
} from '@/composables/study-session'
import { useNoticeStore } from '@/stores/notice-store'
import { useReviewSaver } from './review-saver'
import type { SessionPorts } from '../session-ports'
import type { RoundEffect } from '../session-types'

type SessionPortsDeps = {
  deck_ids: number[]
  ordering: () => MultiDeckOrdering
  rewards: SessionPorts['rewards']
  exit: () => void
}

export function useSessionPorts({
  deck_ids,
  ordering,
  rewards,
  exit
}: SessionPortsDeps): SessionPorts {
  const api = useSessionApi(deck_ids)
  const notices = useSessionNotices()

  function after(ms: number, fn: () => void) {
    const timer = setTimeout(fn, ms)

    return () => clearTimeout(timer)
  }

  return {
    api,
    storage: { read: readStoredSnapshot, write: writeStoredSnapshot, clear: clearPersistedSession },
    clock: { now: () => new Date(), after },
    random: { next: () => Math.random(), uuid: () => crypto.randomUUID() },
    prefs: { ordering },
    rewards,
    notices,
    host: { exit }
  }
}

function useSessionApi(deck_ids: number[]): SessionPorts['api'] {
  const bootstrap_query = useSessionBootstrapQuery(() => deck_ids)
  const restore_ids = ref<number[]>([])
  const restore_query = useCardsByIdsQuery(restore_ids)
  const saver = useReviewSaver()
  const flushDeckReviews = useFlushDeckReviews()
  const closeSession = useCloseStudySessionMutation()
  const record_round = useRecordRoundMutation()
  const save_card = useSaveCardMutation()
  const delete_cards = useDeleteCardsMutation()

  async function fetchBootstrap() {
    const bootstrap = await bootstrap_query.refetch()

    if (bootstrap.status !== 'success') throw new Error('bootstrap', { cause: bootstrap.error })

    return {
      decks: bootstrap.data?.decks ?? [],
      cards: bootstrap.data?.cards ?? [],
      top_up: bootstrap.data?.top_up ?? []
    }
  }

  async function fetchCards(card_ids: number[]) {
    restore_ids.value = card_ids
    const fetched = await restore_query.refetch()

    if (fetched.status !== 'success') throw new Error('cards', { cause: fetched.error })

    return fetched.data ?? []
  }

  async function close(session_id: string) {
    await closeSession.mutateAsync(session_id)
  }

  async function recordRound(effect: RoundEffect) {
    await record_round.mutateAsync(effect)
  }

  function saveCard(card: Card, values: Partial<Card>) {
    return save_card.mutateAsync({ card, values })
  }

  async function deleteCards(cards: Card[]) {
    await delete_cards.mutateAsync(cards)
  }

  return {
    fetchBootstrap,
    fetchCards,
    saveReview: saver.save,
    flushDeckReviews,
    closeSession: close,
    recordRound,
    saveCard,
    deleteCards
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

  function cardSaveFailed() {
    notice.error('toast.error.card-save-failed')
  }

  function deleteFailed() {
    notice.error('toast.error.delete-cards-failed')
  }

  return { loadFailed, saveFailed, cardSaveFailed, deleteFailed }
}
