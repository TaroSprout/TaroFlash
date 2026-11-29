import {
  clearPersistedSession,
  usePersistedSession,
  type PersistedSession
} from '@/composables/study-session'
import { restoreInputOf, snapshotOf } from '../session-snapshot'
import { restore, seed } from '../session-record'
import type { SessionRecordStore } from './session-record-store'
import type { useCardContent } from './card-content'
import { rollSides } from './card-sides'
import type { DeckResolution } from '../deck-resolution'

type CardContent = ReturnType<typeof useCardContent>

type UseSessionPersistenceOptions = {
  deck_ids: number[]
  store: Pick<SessionRecordStore, 'record' | 'state' | 'commit'>
  content: Pick<CardContent, 'cards' | 'setCards'>
  orderCards: (cards: Card[]) => Card[]
  startingSideFor: DeckResolution['startingSideFor']
  startSession: (options: { silent: boolean }) => void
}

export function useSessionPersistence({
  deck_ids,
  store,
  content,
  orderCards,
  startingSideFor,
  startSession
}: UseSessionPersistenceOptions) {
  const persisted_session = usePersistedSession()
  let released = false

  function persist() {
    const record = store.record.value

    if (record && !released) persisted_session.value = snapshotOf(record)
  }

  function release() {
    released = true
    clearPersistedSession()
  }

  function onSeed(raw: Card[]) {
    const ordered = orderCards(raw)
    content.setCards(ordered)

    const session_id = crypto.randomUUID()
    const queue = ordered.map((card) => card.id)
    const sides = rollSides(ordered, startingSideFor, Math.random)
    const seeded = seed({ session_id, deck_ids, queue, sides })

    store.commit(seeded)
  }

  function onRestore(raw: Card[], persisted: PersistedSession) {
    content.setCards(raw)

    const now = new Date()
    const input = restoreInputOf(persisted, content.cards.value, now)
    const rolls = input.entries.map(() => Math.random())
    const restored = restore({ ...input, rolls })

    store.commit(restored)

    if (store.state.value !== 'summary') startSession({ silent: true })
  }

  return { persist, release, onSeed, onRestore }
}
