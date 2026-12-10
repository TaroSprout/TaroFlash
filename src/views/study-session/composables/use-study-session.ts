import { computed, onScopeDispose, shallowRef, type ComputedRef } from 'vue'
import type { Grade } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { createImageWarmer } from '@/utils/image-warmer'
import { useCardMutations } from '@/composables/card'
import { useCardPrompts } from '@/composables/card-prompts'
import type { MoveTargetPrompt, SessionPrompts } from '../session-prompts'
import { uiFacetOf, sessionViewOf, type StudyView } from '../session-view'
import { createStudySession } from '../session-engine'
import type { SessionPorts, StudyPorts } from '../session-ports'
import type { ScoreInput } from '../session-types'
import type { ScorePlay } from '../session-effects'
import type { StudyInput } from '../session-inputs'

export type ActiveCardHandle = {
  fling: (grade: Grade) => void
  el: () => HTMLElement | undefined
}

type ViewRefs<T> = { readonly [K in keyof T]: ComputedRef<T[K]> }

export type StudyViewRefs = ViewRefs<StudyView>

export type ActiveCardHandles = {
  registerActiveCard: (handle: ActiveCardHandle) => void
  unregisterActiveCard: (handle: ActiveCardHandle) => void
  activeCardEl: () => HTMLElement | undefined
}

export type ScoreHeaderHandle = { play: (play: ScorePlay) => void }

export type ScoreHeaderHandles = {
  registerScoreHeader: (handle: ScoreHeaderHandle) => void
  unregisterScoreHeader: (handle: ScoreHeaderHandle) => void
}

export type StudyHandles = ActiveCardHandles & ScoreHeaderHandles

export type UseStudySession = ReturnType<typeof useStudySession>

export function useStudySession(deck_ids: number[], ports: SessionPorts) {
  const prompts = useSessionPrompts()
  const active_card_handle = shallowRef<ActiveCardHandle | null>(null)
  const score_header = useScoreHeader()
  const study_ports: StudyPorts = {
    ...ports,
    card: { fling: (grade) => active_card_handle.value?.fling(grade) },
    score: score_header.port,
    sfx: (id) => void emitSfx(id),
    prompts,
    covers: createImageWarmer()
  }
  const engine = createStudySession({ deck_ids }, study_ports)
  const initial = engine.getState()
  const state = shallowRef(initial)

  const session = computed(() => state.value.session)
  const session_facet = computed(() => sessionViewOf(session.value))
  const ui_facet = computed(() => uiFacetOf(state.value))
  const view: StudyViewRefs = {
    ...refsOf(session_facet),
    ...refsOf(ui_facet)
  }

  const unsubscribe = engine.subscribe((next) => (state.value = next))
  engine.open()
  onScopeDispose(() => {
    unsubscribe()
    engine.dispose()
  })

  function dispatch(input: StudyInput) {
    engine.dispatch(input)
  }

  function registerActiveCard(handle: ActiveCardHandle) {
    active_card_handle.value = handle
  }

  function unregisterActiveCard(handle: ActiveCardHandle) {
    if (active_card_handle.value === handle) active_card_handle.value = null
  }

  function activeCardEl() {
    return active_card_handle.value?.el()
  }

  const handles: StudyHandles = {
    registerActiveCard,
    unregisterActiveCard,
    activeCardEl,
    ...score_header.handles
  }

  return { view, dispatch, handles }
}

function useScoreHeader() {
  const header = shallowRef<ScoreHeaderHandle | null>(null)
  const held = shallowRef<ScorePlay | null>(null)

  function play(score_play: ScorePlay) {
    if (header.value) return header.value.play(score_play)

    held.value = score_play
  }

  function registerScoreHeader(handle: ScoreHeaderHandle) {
    const waiting = held.value

    header.value = handle
    held.value = null

    if (waiting) handle.play(waiting)
  }

  function unregisterScoreHeader(handle: ScoreHeaderHandle) {
    if (header.value === handle) header.value = null
  }

  const handles: ScoreHeaderHandles = { registerScoreHeader, unregisterScoreHeader }

  return { port: { play }, handles }
}

export function completionOf({ beat }: ScorePlay): ScoreInput {
  return beat === 'sweep' ? { type: 'score-swept' } : { type: 'score-banked' }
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
