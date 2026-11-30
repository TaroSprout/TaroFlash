import { computed, onScopeDispose, shallowRef, type ComputedRef } from 'vue'
import type { Grade, RecordLog } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { createSessionPresenter, type PresenterPorts } from '../presenter-shell'
import { ratingPreviewOf, viewOf, type PresenterView } from '../presenter-view'
import type { StudySessionEngine } from '../session-engine'

export type ActiveCardHandle = {
  fling: (grade: Grade) => void
  el: () => HTMLElement | undefined
}

export type PresenterViewRefs = {
  readonly [K in keyof PresenterView]: ComputedRef<PresenterView[K]>
} & {
  readonly rating_preview: ComputedRef<RecordLog | undefined>
}

export type ActiveCardHandles = {
  registerActiveCard: (handle: ActiveCardHandle) => void
  unregisterActiveCard: (handle: ActiveCardHandle) => void
  activeCardEl: () => HTMLElement | undefined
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

  const current = computed(() => viewOf(state.value))
  const session = computed(() => state.value.session)
  const preview_at = computed(() => state.value.preview_at)
  const view: PresenterViewRefs = {
    position: computed(() => current.value.position),
    can_edit: computed(() => current.value.can_edit),
    editing: computed(() => current.value.editing),
    is_selecting: computed(() => current.value.is_selecting),
    open_category: computed(() => current.value.open_category),
    summary_editing_card_id: computed(() => current.value.summary_editing_card_id),
    handing_off: computed(() => current.value.handing_off),
    preview_card: computed(() => current.value.preview_card),
    preview_side: computed(() => current.value.preview_side),
    announcement: computed(() => current.value.announcement),
    display_side: computed(() => current.value.display_side),
    primed: computed(() => current.value.primed),
    rating_preview: computed(() =>
      ratingPreviewOf({ session: session.value, preview_at: preview_at.value })
    )
  }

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

  const handles: ActiveCardHandles = { registerActiveCard, unregisterActiveCard, activeCardEl }

  return { view, dispatch: presenter.dispatch, handles }
}
