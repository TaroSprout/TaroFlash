import { clearPersistedSession, writeStoredSnapshot } from '@/composables/study-session'
import { restoreInputOf, snapshotOf, type PersistedSession } from '../session-snapshot'
import { restore, seed } from '../session-record'
import { contentOf } from '../study-session'
import type { SessionRecordStore } from './session-record-store'
import type { QueueDraft } from '../deck-index'

type UseSessionPersistenceOptions = {
  deck_ids: number[]
  store: Pick<SessionRecordStore, 'record' | 'state' | 'commit'>
  draft: (cards: Card[]) => QueueDraft
  startSession: (options: { silent: boolean }) => void
}

export function useSessionPersistence({
  deck_ids,
  store,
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
    const now = new Date()
    const { cards, sides } = draft(raw)
    const content = contentOf(cards, now)

    const session_id = crypto.randomUUID()
    const queue = cards.map((card) => card.id)
    const seeded = seed({ session_id, deck_ids, queue, sides })

    store.commit(seeded, content)
  }

  function onRestore(raw: Card[], persisted: PersistedSession) {
    const now = new Date()
    const content = contentOf(raw, now)

    const input = restoreInputOf(persisted, content, now)
    const rolls = input.entries.map(() => Math.random())
    const restored = restore({ ...input, rolls })

    store.commit(restored, content)

    if (store.state.value !== 'summary') startSession({ silent: true })
  }

  return { persist, release, onSeed, onRestore }
}
