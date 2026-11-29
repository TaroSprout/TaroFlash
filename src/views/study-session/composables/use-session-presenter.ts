import { computed, onScopeDispose, shallowRef } from 'vue'
import type { Grade } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { createSessionPresenter, type PresenterPorts } from '../presenter-shell'
import { viewOf } from '../presenter-view'
import type { StudySessionEngine } from '../session-engine'

export type ActiveCardHandle = {
  fling: (grade: Grade) => void
  el: () => HTMLElement | undefined
}

export type UseSessionPresenter = ReturnType<typeof useSessionPresenter>

type SessionPresenterPorts = Pick<PresenterPorts, 'session' | 'rewarding' | 'clock'>

export function useSessionPresenter(engine: StudySessionEngine, ports: SessionPresenterPorts) {
  const active_card_handle = shallowRef<ActiveCardHandle | null>(null)
  const presenter = createSessionPresenter(engine, {
    ...ports,
    fling: (grade) => active_card_handle.value?.fling(grade),
    sfx: (id) => void emitSfx(id)
  })
  const initial = presenter.getState()
  const state = shallowRef(initial)

  const view = computed(() => viewOf(state.value))
  const position = computed(() => view.value.position)
  const can_edit = computed(() => view.value.can_edit)
  const editing = computed(() => view.value.editing)
  const is_selecting = computed(() => view.value.is_selecting)
  const open_category = computed(() => view.value.open_category)
  const summary_editing_card_id = computed(() => view.value.summary_editing_card_id)
  const handing_off = computed(() => view.value.handing_off)
  const preview_card = computed(() => view.value.preview_card)
  const preview_side = computed(() => view.value.preview_side)
  const announcement = computed(() => view.value.announcement)
  const display_side = computed(() => view.value.display_side)
  const primed = computed(() => view.value.primed)
  const rating_preview = computed(() => view.value.rating_preview)

  const unsubscribe = presenter.subscribe((next) => (state.value = next))
  onScopeDispose(() => {
    unsubscribe()
    presenter.dispose()
  })

  function registerActiveCard(handle: ActiveCardHandle) {
    active_card_handle.value = handle
  }

  function unregisterActiveCard(handle: ActiveCardHandle) {
    if (active_card_handle.value === handle) active_card_handle.value = null
  }

  function activeCardEl() {
    return active_card_handle.value?.el()
  }

  return {
    state,
    position,
    can_edit,
    editing,
    is_selecting,
    open_category,
    summary_editing_card_id,
    handing_off,
    preview_card,
    preview_side,
    announcement,
    display_side,
    primed,
    rating_preview,
    dispatch: presenter.dispatch,
    registerActiveCard,
    unregisterActiveCard,
    activeCardEl
  }
}
