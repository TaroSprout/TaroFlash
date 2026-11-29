import { computed, onScopeDispose, shallowRef } from 'vue'
import type { SessionStep } from '../session-record'
import {
  UNOPENED,
  reduce,
  stepSession,
  type SessionEvent,
  type SessionTransition,
  type StudySession
} from '../study-session'
import { createSessionRunner } from '../session-engine'
import type { SessionPorts } from '../session-ports'
import {
  activeId,
  cardsOf,
  currentIndex,
  decksOf,
  isEnding,
  lifecycleOf,
  nextId,
  recordOf,
  resultsOf,
  reviewedCount,
  type StudyCard
} from '../session-progress'

type SessionRecordStoreDeps = {
  ports: SessionPorts
  retry: () => void
}

export type SessionRecordStore = ReturnType<typeof useSessionRecordStore>

const NO_CARDS: ReadonlyMap<number, Card> = new Map()

export function useSessionRecordStore({ ports, retry }: SessionRecordStoreDeps) {
  const _session = shallowRef<StudySession>(UNOPENED)
  const runner = createSessionRunner(ports, { dispatch, retry })

  const session = computed(() => _session.value)
  const record = computed(() => recordOf(_session.value))
  const content = computed(() =>
    _session.value.status === 'live' ? _session.value.cards : NO_CARDS
  )
  const decks = computed(() => decksOf(_session.value))
  const state = computed(() => lifecycleOf(_session.value))
  const loading = computed(() => _session.value.status === 'loading')
  const is_ending = computed(() => isEnding(_session.value))
  const is_cover = computed(() => state.value === 'loading' || state.value === 'cover')
  const can_start = computed(() => state.value === 'cover')

  const active_id = computed(() => (record.value ? activeId(record.value) : null))

  const cards = computed<StudyCard[]>(() => cardsOf(_session.value))

  const active_card = computed(() => cards.value.find((c) => c.id === active_id.value))

  const next_card = computed(() => {
    const next_id = record.value ? nextId(record.value) : null

    return cards.value.find((c) => c.id === next_id)
  })

  const results = computed(() => (record.value ? resultsOf(record.value) : []))
  const reviewed_count = computed(() => (record.value ? reviewedCount(record.value) : 0))
  const current_index = computed(() => (record.value ? currentIndex(record.value) : 0))

  onScopeDispose(runner.dispose)

  function apply(next: SessionTransition) {
    _session.value = next.state
    runner.run(next.effects)
  }

  function dispatch(input: SessionStep | SessionEvent) {
    const current = _session.value
    const next = typeof input === 'function' ? stepSession(current, input) : reduce(current, input)

    apply(next)
  }

  return {
    session,
    record,
    content,
    decks,
    state,
    loading,
    is_ending,
    is_cover,
    can_start,
    active_id,
    cards,
    active_card,
    next_card,
    results,
    reviewed_count,
    current_index,
    dispatch
  }
}
