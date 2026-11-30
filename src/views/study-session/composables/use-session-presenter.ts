import { computed, onMounted, onScopeDispose, shallowRef, type ComputedRef } from 'vue'
import type { Grade } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { useCardPrompts } from '@/composables/card-prompts'
import { createSessionPresenter } from '../presenter-shell'
import {
  presenterFacetOf,
  ratingPreviewOf,
  sessionViewOf,
  type PresenterView
} from '../presenter-view'
import { createStudySession } from '../session-engine'
import type { SessionPorts } from '../session-ports'

export type ActiveCardHandle = {
  fling: (grade: Grade) => void
  el: () => HTMLElement | undefined
}

type ViewRefs<T> = { readonly [K in keyof T]: ComputedRef<T[K]> }

export type PresenterViewRefs = ViewRefs<PresenterView>

export type ActiveCardHandles = {
  registerActiveCard: (handle: ActiveCardHandle) => void
  unregisterActiveCard: (handle: ActiveCardHandle) => void
  activeCardEl: () => HTMLElement | undefined
}

export type UseSessionPresenter = ReturnType<typeof useSessionPresenter>

export function useSessionPresenter(
  deck_ids: number[],
  ports: SessionPorts,
  rewarding: () => boolean
) {
  const { confirmDelete } = useCardPrompts()
  const active_card_handle = shallowRef<ActiveCardHandle | null>(null)
  const engine = createStudySession({ deck_ids }, ports)
  const presenter = createSessionPresenter(engine, {
    session: engine.dispatch,
    rewarding,
    clock: ports.clock,
    fling: (grade) => active_card_handle.value?.fling(grade),
    sfx: (id) => void emitSfx(id),
    prompts: { confirmDelete }
  })
  const initial = presenter.getState()
  const state = shallowRef(initial)

  const session = computed(() => state.value.session)
  const preview_at = computed(() => state.value.preview_at)
  const session_facet = computed(() => sessionViewOf(session.value))
  const presenter_facet = computed(() => presenterFacetOf(state.value))
  const rating_preview = computed(() =>
    ratingPreviewOf({ session: session.value, preview_at: preview_at.value })
  )
  const view: PresenterViewRefs = {
    ...refsOf(session_facet),
    ...refsOf(presenter_facet),
    rating_preview
  }

  const unsubscribe = presenter.subscribe((next) => (state.value = next))
  onMounted(() => presenter.dispatch({ type: 'intent', intent: { kind: 'open' } }))
  onScopeDispose(() => {
    unsubscribe()
    presenter.dispose()
    engine.dispose()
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

function refsOf<T extends object>(facet: ComputedRef<T>): ViewRefs<T> {
  const keys = Object.keys(facet.value) as (keyof T)[]
  const refs = keys.map((key) => [key, computed(() => facet.value[key])])

  return Object.fromEntries(refs) as ViewRefs<T>
}
