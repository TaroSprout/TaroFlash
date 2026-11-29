import { computed, shallowRef } from 'vue'
import type { SessionEffect, SessionRecord, SessionStep, Transition } from '../session-record'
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
  content: () => ReadonlyMap<number, Card>
  run: (effects: readonly SessionEffect[]) => Promise<void> | undefined
  onChange: () => void
}

export type SessionRecordStore = ReturnType<typeof useSessionRecordStore>

export function useSessionRecordStore({ content, run, onChange }: SessionRecordStoreDeps) {
  const _record = shallowRef<SessionRecord | null>(null)

  const record = computed(() => _record.value)
  const state = computed(() => lifecycleOf(_record.value))
  const is_ending = computed(() => isEnding(_record.value))
  const is_cover = computed(() => state.value === 'loading' || state.value === 'cover')

  const active_id = computed(() => (_record.value ? activeId(_record.value) : null))

  const cards = computed<StudyCard[]>(() => {
    if (!_record.value) return []

    const by_id = content()
    return cardsOf(_record.value, by_id)
  })

  const active_card = computed(() => cards.value.find((c) => c.id === active_id.value))

  const next_card = computed(() => {
    const next_id = _record.value ? nextId(_record.value) : null

    return cards.value.find((c) => c.id === next_id)
  })

  const results = computed(() => (_record.value ? resultsOf(_record.value) : []))
  const reviewed_count = computed(() => (_record.value ? reviewedCount(_record.value) : 0))
  const current_index = computed(() => (_record.value ? currentIndex(_record.value) : 0))

  function commit(transition: Transition): Promise<void> | undefined {
    const changed = transition.record !== _record.value

    _record.value = transition.record
    const saving = run(transition.effects)

    if (changed) onChange()

    return saving
  }

  function dispatch(step: SessionStep): Promise<void> | undefined {
    const current = _record.value

    if (!current) return undefined

    const transition = step(current)
    return commit(transition)
  }

  return {
    record,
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
