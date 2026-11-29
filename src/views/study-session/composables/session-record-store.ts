import { computed, shallowRef } from 'vue'
import type { SessionEffect, SessionStep, Transition } from '../session-record'
import {
  liveSession,
  reduce,
  stepSession,
  type SessionEvent,
  type SessionTransition,
  type StudySession
} from '../study-session'
import {
  activeId,
  cardsOf,
  currentIndex,
  isEnding,
  lifecycleOf,
  nextId,
  resultsOf,
  reviewedCount,
  type StudyCard
} from '../session-progress'

type SessionRecordStoreDeps = {
  run: (effects: readonly SessionEffect[]) => Promise<void> | undefined
  onChange: () => void
}

export type SessionRecordStore = ReturnType<typeof useSessionRecordStore>

const NO_CARDS: ReadonlyMap<number, Card> = new Map()

export function useSessionRecordStore({ run, onChange }: SessionRecordStoreDeps) {
  const _session = shallowRef<StudySession | null>(null)

  const record = computed(() => _session.value?.record ?? null)
  const content = computed(() => _session.value?.cards ?? NO_CARDS)
  const state = computed(() => lifecycleOf(record.value))
  const is_ending = computed(() => isEnding(record.value))
  const is_cover = computed(() => state.value === 'loading' || state.value === 'cover')

  const active_id = computed(() => (record.value ? activeId(record.value) : null))

  const cards = computed<StudyCard[]>(() => (_session.value ? cardsOf(_session.value) : []))

  const active_card = computed(() => cards.value.find((c) => c.id === active_id.value))

  const next_card = computed(() => {
    const next_id = record.value ? nextId(record.value) : null

    return cards.value.find((c) => c.id === next_id)
  })

  const results = computed(() => (record.value ? resultsOf(record.value) : []))
  const reviewed_count = computed(() => (record.value ? reviewedCount(record.value) : 0))
  const current_index = computed(() => (record.value ? currentIndex(record.value) : 0))

  function apply(next: SessionTransition): Promise<void> | undefined {
    const changed = next.state.record !== record.value

    _session.value = next.state
    const saving = run(next.effects)

    if (changed) onChange()

    return saving
  }

  function commit(transition: Transition, content: ReadonlyMap<number, Card>) {
    const live = liveSession(transition, content)

    return apply(live)
  }

  function dispatch(input: SessionStep | SessionEvent): Promise<void> | undefined {
    const current = _session.value

    if (!current) return undefined

    const next = typeof input === 'function' ? stepSession(current, input) : reduce(current, input)
    return apply(next)
  }

  return {
    record,
    content,
    state,
    is_ending,
    is_cover,
    active_id,
    cards,
    active_card,
    next_card,
    results,
    reviewed_count,
    current_index,
    commit,
    dispatch
  }
}
