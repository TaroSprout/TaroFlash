import { onMounted, ref } from 'vue'
import { useSessionBootstrapQuery, useCardsByIdsQuery } from '@/api/cards'
import { readStoredSnapshot } from '@/composables/study-session'
import type { SessionEvent, StudySession } from '../study-session'
import type { QueueDraft } from '../deck-index'

type SessionBootstrap = { decks: SessionDeck[]; cards: Card[] }

type UseSessionCardsOptions = {
  deck_ids: number[]
  session: () => StudySession
  dispatch: (event: SessionEvent) => void
  draft: (cards: Card[], decks: readonly SessionDeck[]) => QueueDraft
}

/**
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
export function useSessionCards({ deck_ids, session, dispatch, draft }: UseSessionCardsOptions) {
  const bootstrap_query = useSessionBootstrapQuery(() => deck_ids)

  const restore_ids = ref<number[]>([])
  const restore_query = useCardsByIdsQuery(restore_ids)

  onMounted(open)

  function open() {
    const stored = readStoredSnapshot()

    dispatch({ type: 'opened', deck_ids, stored })
    load()
  }

  function retry() {
    dispatch({ type: 'retried' })
    load()
  }

  async function load() {
    const booting = session()

    if (booting.status !== 'loading') return

    const { attempt } = booting
    const bootstrap = await bootstrap_query.refetch()

    if (bootstrap.status !== 'success') return dispatch({ type: 'load-failed', attempt })

    reportBootstrap(attempt, bootstrap.data)
    await loadRestore(attempt)
  }

  function reportBootstrap(attempt: number, data: SessionBootstrap | undefined) {
    const decks = data?.decks ?? []
    const queue = draft(data?.cards ?? [], decks)
    const session_id = crypto.randomUUID()
    const at = new Date()

    dispatch({ type: 'bootstrap-loaded', attempt, decks, draft: { session_id, ...queue }, at })
  }

  async function loadRestore(attempt: number) {
    const booting = session()

    if (booting.status !== 'loading' || !booting.pending_restore) return

    const { queue, entries } = booting.pending_restore
    restore_ids.value = queue
    const fetched = await restore_query.refetch()

    if (fetched.status !== 'success') return dispatch({ type: 'load-failed', attempt })

    const cards = fetched.data ?? []
    const rolls = entries.map(() => Math.random())
    const at = new Date()

    dispatch({ type: 'restore-loaded', attempt, cards, rolls, at })
  }

  return { retry }
}
