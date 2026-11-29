import { computed, onMounted, onScopeDispose, ref, shallowRef } from 'vue'
import {
  useCardsByIdsQuery,
  useDeleteCardsMutation,
  useSaveCardMutation,
  useSessionBootstrapQuery
} from '@/api/cards'
import { useCloseStudySessionMutation, useFlushDeckReviews } from '@/api/reviews'
import {
  clearPersistedSession,
  readStoredSnapshot,
  writeStoredSnapshot
} from '@/composables/study-session'
import { useNoticeStore } from '@/stores/notice-store'
import { useReviewSaver } from './review-saver'
import { UNOPENED } from '../session-boot'
import type { StudySession } from '../study-session'
import { createStudySession, type SessionCommand, type StudySessionEngine } from '../session-engine'
import type { SessionPorts } from '../session-ports'
import type { AwardEffect } from '../session-rewards'
import {
  activeId,
  cardsOf,
  currentIndex,
  decksOf,
  isEnding,
  lifecycleOf,
  nextId,
  recordOf,
  resultsOf
} from '../session-progress'

type SessionPortsDeps = {
  deck_ids: number[]
  ordering: () => MultiDeckOrdering
  award: (effect: AwardEffect) => void
  exit: () => void
}

const NO_CARDS: ReadonlyMap<number, Card> = new Map()

export type SessionDispatch = (command: SessionCommand) => void

export type StudySessionView = ReturnType<typeof useStudySession>

export function useStudySession() {
  const session = shallowRef<StudySession>(UNOPENED)

  const record = computed(() => recordOf(session.value))
  const content = computed(() => (session.value.status === 'live' ? session.value.cards : NO_CARDS))
  const decks = computed(() => decksOf(session.value))
  const state = computed(() => lifecycleOf(session.value))
  const loading = computed(() => session.value.status === 'loading')
  const saving = computed(() => session.value.status === 'live' && session.value.saving)
  const is_ending = computed(() => isEnding(session.value))
  const is_cover = computed(() => state.value === 'loading' || state.value === 'cover')
  const can_start = computed(() => state.value === 'cover')
  const active_id = computed(() => (record.value ? activeId(record.value) : null))
  const cards = computed(() => cardsOf(session.value))
  const active_card = computed(() => cards.value.find((card) => card.id === active_id.value))
  const next_card = computed(() => {
    const next_id = record.value ? nextId(record.value) : null

    return cards.value.find((card) => card.id === next_id)
  })
  const results = computed(() => (record.value ? resultsOf(record.value) : []))
  const current_index = computed(() => (record.value ? currentIndex(record.value) : 0))

  function connect(deck_ids: number[], ports: SessionPorts): StudySessionEngine {
    const engine = createStudySession({ deck_ids }, ports)
    const unsubscribe = engine.subscribe((next) => (session.value = next))

    onMounted(() => engine.dispatch({ type: 'open' }))
    onScopeDispose(() => {
      unsubscribe()
      engine.dispose()
    })

    return engine
  }

  return {
    session,
    record,
    content,
    decks,
    state,
    loading,
    saving,
    is_ending,
    is_cover,
    can_start,
    active_id,
    cards,
    active_card,
    next_card,
    results,
    current_index,
    connect
  }
}

export function useSessionPorts({
  deck_ids,
  ordering,
  award,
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
    rewards: { award },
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
  const save_card = useSaveCardMutation()
  const delete_cards = useDeleteCardsMutation()

  async function fetchBootstrap() {
    const bootstrap = await bootstrap_query.refetch()

    if (bootstrap.status !== 'success') throw new Error('bootstrap', { cause: bootstrap.error })

    return { decks: bootstrap.data?.decks ?? [], cards: bootstrap.data?.cards ?? [] }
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
