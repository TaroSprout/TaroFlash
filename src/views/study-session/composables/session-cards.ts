import { onMounted, ref } from 'vue'
import { useSessionBootstrapQuery, useCardsByIdsQuery } from '@/api/cards'
import { useNoticeStore } from '@/stores/notice-store'
import { clearPersistedSession, readStoredSnapshot } from '@/composables/study-session'
import { parseSnapshot, type PersistedSession } from '../session-snapshot'

type UseSessionCardsOptions = {
  deckIds: () => number[]
  seed: (cards: Card[]) => void
  restore: (cards: Card[], persisted: PersistedSession) => void
  onMissingDeck: () => void
}

/**
 * Bootstraps a study session across one or more decks in a single request:
 * resolves the decks (pacing + appearance) and the merged, server-capped study
 * queue, then seeds the session from server truth. Exposes the resolved
 * `sessionDecks` so the controller can schedule per deck and the shell can
 * render titles/covers.
 *
 * Pinia Colada exposes the cached value synchronously while a background refetch
 * runs, and after the prior session's review flush the cache often holds a stale
 * snapshot (everything capped/done, or future-dated cards). Seeding from that
 * ends the session immediately, so we await `refetch()` for a populated queue.
 *
 * If a sessionStorage snapshot exists (a refresh mid-session), the locked queue
 * from that snapshot is restored by id instead of re-selecting due cards —
 * otherwise newly-due cards would leak into an in-progress session. The decks
 * still come from the bootstrap (its card list is ignored on restore).
 */
export function useSessionCards({ deckIds, seed, restore, onMissingDeck }: UseSessionCardsOptions) {
  const notice = useNoticeStore()

  const loading = ref(true)
  const sessionDecks = ref<SessionDeck[]>([])

  const bootstrap_query = useSessionBootstrapQuery(deckIds)

  const restore_ids = ref<number[]>([])
  const restore_query = useCardsByIdsQuery(restore_ids)

  onMounted(load)

  async function load() {
    if (!deckIds().length) {
      onMissingDeck()
      return
    }

    loading.value = true

    const bootstrap = await bootstrap_query.refetch()

    if (bootstrap.status !== 'success') {
      _handleLoadFailure()
      return
    }

    sessionDecks.value = bootstrap.data?.decks ?? []

    const deck_ids = deckIds()
    const persisted = readOwnPersistedSession(deck_ids)

    if (persisted) {
      await _restoreSession(persisted)
      return
    }

    seed(bootstrap.data?.cards ?? [])
    loading.value = false
  }

  /**
   * Refetches the whole locked queue by id — reviewed cards included. The
   * summary renders real cards per category, so their back text and images have
   * to survive a mid-session refresh; the snapshot only stores ids. Re-serving
   * is prevented downstream, where `restoreCards` marks them from `results`.
   */
  async function _restoreSession(persisted: PersistedSession) {
    restore_ids.value = persisted.queue

    if (!restore_ids.value.length) {
      restore([], persisted)
      loading.value = false
      return
    }

    const state = await restore_query.refetch()

    if (state.status !== 'success') {
      _handleLoadFailure()
      return
    }

    restore(state.data ?? [], persisted)
    loading.value = false
  }

  /** Bootstrap fetch failed — stop the spinner and offer a retry via a blocking panel. */
  function _handleLoadFailure() {
    loading.value = false
    notice.error('study-session.load-error', {
      subMessage: 'study-session.load-error-sub',
      variant: 'panel',
      actions: [{ label: 'notice.retry-label', onClick: load, closesOnClick: true }]
    })
  }

  return { loading, sessionDecks }
}

function readOwnPersistedSession(deck_ids: number[]) {
  const stored = readStoredSnapshot()
  const persisted = parseSnapshot(stored)

  if (stored === undefined) return undefined
  if (persisted && isSameDeckSet(persisted.deck_ids, deck_ids)) return persisted

  clearPersistedSession()
  return undefined
}

function isSameDeckSet(left_ids: number[], right_ids: number[]) {
  const left_set = new Set(left_ids)
  const right_set = new Set(right_ids)

  return left_set.size === right_set.size && right_ids.every((id) => left_set.has(id))
}
