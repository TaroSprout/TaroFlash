import { clearPersistedSession, writeStoredSnapshot } from '@/composables/study-session'
import { restoreInputOf, snapshotOf, type PersistedSession } from '../session-snapshot'
import { restore, seed } from '../session-record'
import type { SessionRecordStore } from './session-record-store'
import type { useCardContent } from './card-content'
import type { QueueDraft } from '../deck-index'

type CardContent = ReturnType<typeof useCardContent>

type UseSessionPersistenceOptions = {
  deck_ids: number[]
  store: Pick<SessionRecordStore, 'record' | 'state' | 'commit'>
  content: Pick<CardContent, 'cards' | 'setCards'>
  draft: (cards: Card[]) => QueueDraft
  startSession: (options: { silent: boolean }) => void
}

export function useSessionPersistence({
  deck_ids,
  store,
  content,
  draft,
  startSession
}: UseSessionPersistenceOptions) {
  let released = false

  function persist() {
    const record = store.record.value

    if (!record || released) return

    const snapshot = snapshotOf(record)
    writeStoredSnapshot(snapshot)
  }

  function release() {
    released = true
    clearPersistedSession()
  }

  function onSeed(raw: Card[]) {
    const { cards, sides } = draft(raw)
    content.setCards(cards)

    const session_id = crypto.randomUUID()
    const queue = cards.map((card) => card.id)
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
