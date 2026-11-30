import { computed, onMounted, onScopeDispose, shallowRef, type ComputedRef } from 'vue'
import type { Grade } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { useCardMutations } from '@/composables/card'
import { useCardPrompts } from '@/composables/card-prompts'
import { createSessionPresenter } from '../presenter-shell'
import type { MoveTargetPrompt, SessionPrompts } from '../session-prompts'
import {
  presenterFacetOf,
  ratingPreviewOf,
  sessionViewOf,
  type PresenterView
} from '../presenter-view'
import { createStudySession } from '../session-engine'
import type { SessionPorts, StudyPorts } from '../session-ports'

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

export function useSessionPresenter(deck_ids: number[], ports: SessionPorts) {
  const prompts = useSessionPrompts()
  const active_card_handle = shallowRef<ActiveCardHandle | null>(null)
  const study_ports: StudyPorts = {
    ...ports,
    card: { fling: (grade) => active_card_handle.value?.fling(grade) },
    sfx: (id) => void emitSfx(id),
    prompts
  }
  const engine = createStudySession({ deck_ids }, study_ports)
  const presenter = createSessionPresenter(engine, { ...study_ports, session: engine.dispatch })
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

function useSessionPrompts(): SessionPrompts {
  const { confirmDelete, openMoveModal } = useCardPrompts()
  const mutations = useCardMutations(() => undefined)

  function pickMoveTarget({ cards, source_deck_ids, current_deck_id }: MoveTargetPrompt) {
    const card_ids = cards.map((card) => card.id)

    function move(target_deck_id: number) {
      return mutations.moveCards({ target_deck_id, card_ids, source_deck_ids })
    }

    return openMoveModal(cards, cards.length, current_deck_id, move)
  }

  return { confirmDelete, pickMoveTarget }
}
