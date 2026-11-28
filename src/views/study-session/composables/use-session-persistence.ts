import { usePersistedSession, type PersistedSession } from '@/composables/study-session'
import { snapshotOf } from '../session-snapshot'
import type { useSessionEngine } from './session-engine'
import type { useStudyRewards } from './use-study-rewards'

type SessionEngine = ReturnType<typeof useSessionEngine>

type StudyRewards = ReturnType<typeof useStudyRewards>

type UseSessionPersistenceOptions = {
  deck_ids: number[]
  engine: Pick<SessionEngine, 'record' | 'state' | 'setCards' | 'restoreCards' | 'startSession'>
  study_rewards: Pick<StudyRewards, 'restore'>
}

export function useSessionPersistence({
  deck_ids,
  engine,
  study_rewards
}: UseSessionPersistenceOptions) {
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
    study_rewards.restore({
      cards: raw,
      results: persisted.results,
      completed: persisted.completed
    })
    engine.restoreCards(raw, persisted)

    if (engine.state.value !== 'summary') engine.startSession({ silent: true })
  }

  return { persist, onSeed, onRestore }
}
