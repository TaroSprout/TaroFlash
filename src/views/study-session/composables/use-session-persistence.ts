import { usePersistedSession, type PersistedSession } from '@/composables/study-session'
import { restoreInputOf, snapshotOf } from '../session-snapshot'
import { restore, seed } from '../session-record'
import type { SessionRecordStore } from './session-record-store'
import type { useCardContent } from './card-content'

type CardContent = ReturnType<typeof useCardContent>

type UseSessionPersistenceOptions = {
  deck_ids: number[]
  store: Pick<SessionRecordStore, 'record' | 'state' | 'commit'>
  content: Pick<CardContent, 'cards' | 'setCards'>
  orderCards: (cards: Card[]) => Card[]
  startSession: (options: { silent: boolean }) => void
}

export function useSessionPersistence({
  deck_ids,
  store,
  content,
  orderCards,
  startSession
}: UseSessionPersistenceOptions) {
  const persisted_session = usePersistedSession()

  function persist() {
    const record = store.record.value

    if (record) persisted_session.value = snapshotOf(record)
  }

  function onSeed(raw: Card[]) {
    const ordered = orderCards(raw)
    content.setCards(ordered)

    const session_id = crypto.randomUUID()
    const queue = ordered.map((card) => card.id)
    const seeded = seed({ session_id, deck_ids, queue })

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

  return { persist, onSeed, onRestore }
}
