import { ref } from 'vue'
import { usePersistedSession, type PersistedSession } from '@/composables/study-session'
import type { useSessionEngine } from './session-engine'
import type { useStudyRewards } from './use-study-rewards'

type SessionEngine = ReturnType<typeof useSessionEngine>

type StudyRewards = ReturnType<typeof useStudyRewards>

type UseSessionPersistenceOptions = {
  deck_ids: number[]
  engine: Pick<
    SessionEngine,
    'cards' | 'state' | 'durableResults' | 'setCards' | 'restoreCards' | 'startSession'
  >
  study_rewards: Pick<StudyRewards, 'restore' | 'snapshot'>
}

export function useSessionPersistence({
  deck_ids,
  engine,
  study_rewards
}: UseSessionPersistenceOptions) {
  const persisted_session = usePersistedSession()

  const session_id = ref('')
  const restored_into_summary = ref(false)

  function persist() {
    persisted_session.value = {
      session_id: session_id.value,
      deck_ids,
      card_ids: engine.cards.value.map((c) => c.id),
      results: engine.durableResults(),
      completed: engine.state.value === 'summary',
      rewards: study_rewards.snapshot()
    }
  }

  function onSeed(cards: Card[]) {
    session_id.value = crypto.randomUUID()
    engine.setCards(cards)
  }

  function onRestore(raw: Card[], persisted: PersistedSession) {
    session_id.value = persisted.session_id
    restored_into_summary.value = persisted.completed
    study_rewards.restore({
      cards: raw,
      results: persisted.results,
      rewards: persisted.rewards
    })
    engine.restoreCards(raw, {
      card_ids: persisted.card_ids,
      results: persisted.results,
      completed: persisted.completed
    })
    if (engine.state.value !== 'summary') engine.startSession({ silent: true })
  }

  return {
    session_id,
    restored_into_summary,
    persist,
    onSeed,
    onRestore
  }
}
