import { usePersistedSession, type PersistedSession } from '@/composables/study-session'
import { snapshotOf } from '../session-snapshot'
import type { useSessionEngine } from './session-engine'

type SessionEngine = ReturnType<typeof useSessionEngine>

type UseSessionPersistenceOptions = {
  deck_ids: number[]
  engine: Pick<SessionEngine, 'record' | 'state' | 'setCards' | 'restoreCards' | 'startSession'>
}

export function useSessionPersistence({ deck_ids, engine }: UseSessionPersistenceOptions) {
  const persisted_session = usePersistedSession()

  function persist() {
    const record = engine.record.value

    if (record) persisted_session.value = snapshotOf(record)
  }

  function onSeed(cards: Card[]) {
    const session_id = crypto.randomUUID()

    engine.setCards(cards, { session_id, deck_ids })
  }

  function onRestore(raw: Card[], persisted: PersistedSession) {
    engine.restoreCards(raw, persisted)

    if (engine.state.value !== 'summary') engine.startSession({ silent: true })
  }

  return { persist, onSeed, onRestore }
}
