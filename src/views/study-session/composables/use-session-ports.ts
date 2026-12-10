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
  useRecordRoundMutation,
  useRunQuery
} from '@/api/reviews'
import {
  clearPersistedSession,
  readStoredSnapshot,
  writeStoredSnapshot
} from '@/composables/study-session'
import { useNoticeStore } from '@/stores/notice-store'
import { FRESH_RUN } from '@/utils/run/defaults'
import { useReviewSaver } from './review-saver'
import type { SessionPorts } from '../session-ports'
import type { RoundEffect } from '../session-types'

type SessionPortsDeps = {
  deck_ids: number[]
  rewards: SessionPorts['rewards']
  exit: () => void
}

export function useSessionPorts({ deck_ids, rewards, exit }: SessionPortsDeps): SessionPorts {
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
    rewards,
    notices,
    host: { exit }
  }
}

function useSessionApi(deck_ids: number[]): SessionPorts['api'] {
  const bootstrap_query = useSessionBootstrapQuery(() => deck_ids)
  const run_query = useRunQuery()
  const restore_ids = ref<number[]>([])
  const restore_query = useCardsByIdsQuery(restore_ids)
  const saver = useReviewSaver()
  const flushDeckReviews = useFlushDeckReviews()
  const closeSession = useCloseStudySessionMutation()
  const record_round = useRecordRoundMutation()
  const save_card = useSaveCardMutation()
  const delete_cards = useDeleteCardsMutation()

  async function fetchBootstrap() {
    const bootstrap_fetch = bootstrap_query.refetch()
    const run_fetch = run_query.refetch()
    const [bootstrap, run] = await Promise.all([bootstrap_fetch, run_fetch])

    if (bootstrap.status !== 'success') throw new Error('bootstrap', { cause: bootstrap.error })
    if (run.status !== 'success') throw new Error('run', { cause: run.error })

    return {
      decks: bootstrap.data?.decks ?? [],
      cards: bootstrap.data?.cards ?? [],
      top_up: bootstrap.data?.top_up ?? [],
      run: run.data ?? FRESH_RUN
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

  function recordRound(effect: RoundEffect) {
    return record_round.mutateAsync(effect)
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
