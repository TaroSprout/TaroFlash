import { computed, onScopeDispose, shallowRef } from 'vue'
import { createSessionPresenter, type PresenterPorts } from '../presenter-shell'
import { viewOf } from '../presenter-view'
import type { StudySessionEngine } from '../session-engine'

export type UseSessionPresenter = ReturnType<typeof useSessionPresenter>

export function useSessionPresenter(engine: StudySessionEngine, ports: PresenterPorts) {
  const presenter = createSessionPresenter(engine, ports)
  const initial = presenter.getState()
  const state = shallowRef(initial)

  const view = computed(() => viewOf(state.value))
  const position = computed(() => view.value.position)
  const can_edit = computed(() => view.value.can_edit)
  const editing = computed(() => view.value.editing)
  const is_selecting = computed(() => view.value.is_selecting)
  const open_category = computed(() => view.value.open_category)
  const summary_editing_card_id = computed(() => view.value.summary_editing_card_id)

  const unsubscribe = presenter.subscribe((next) => (state.value = next))
  onScopeDispose(() => {
    unsubscribe()
    presenter.dispose()
  })

  return {
    state,
    position,
    can_edit,
    editing,
    is_selecting,
    open_category,
    summary_editing_card_id,
    dispatch: presenter.dispatch
  }
}
