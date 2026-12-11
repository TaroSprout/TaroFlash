import { computed, onScopeDispose, shallowRef, type ComputedRef } from 'vue'
import type { Grade } from 'ts-fsrs'
import type { PayoutFiring } from '@shared/powerups'
import { emitSfx } from '@/sfx/bus'
import { createImageWarmer } from '@/utils/image-warmer'
import type { CardScoreSlot } from '@/utils/animations/card-score'
import { useCardMutations } from '@/composables/card'
import { useCardPrompts } from '@/composables/card-prompts'
import type { MoveTargetPrompt, SessionPrompts } from '../machine/session-prompts'
import { uiFacetOf, sessionViewOf, type StudyView } from '../machine/session-view'
import { createStudySession } from '../shell/session-engine'
import type { SessionPorts, StudyPorts } from '../shell/session-ports'
import type { ScoreInput } from '../machine/machine-types'
import type { BankPlay, PathPlay, ScorePlay, SweepPlay } from '../machine/screen-effects'
import type { StudyInput } from '../machine/session-inputs'
import { usePayoutScoreRelay, type PayoutScoreHandles } from './payout-score-relay'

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

type PlayHandle<P> = { play: (play: P) => void }

export type ScoreHeaderHandle = PlayHandle<BankPlay>

export type RoundPathHandle = PlayHandle<PathPlay>

export type RoundPathHandles = {
  registerRoundPath: (handle: RoundPathHandle) => void
  unregisterRoundPath: (handle: RoundPathHandle) => void
}

export type CardScoreHandle = PlayHandle<SweepPlay>

export type ScoreHeaderHandles = {
  registerScoreHeader: (handle: ScoreHeaderHandle) => void
  unregisterScoreHeader: (handle: ScoreHeaderHandle) => void
}

export type CardScoreHandles = {
  registerCardScore: (handle: CardScoreHandle) => void
  unregisterCardScore: (handle: CardScoreHandle) => void
}

export type LoadoutHandle = { fire: (firings: readonly PayoutFiring[]) => CardScoreSlot[] }

export type LoadoutHandles = {
  registerLoadout: (handle: LoadoutHandle) => void
  unregisterLoadout: (handle: LoadoutHandle) => void
  fireLoadout: (firings: readonly PayoutFiring[]) => CardScoreSlot[]
}

export type StudyHandles = ActiveCardHandles &
  ScoreHeaderHandles &
  RoundPathHandles &
  CardScoreHandles &
  LoadoutHandles &
  PayoutScoreHandles

export type UseStudySession = ReturnType<typeof useStudySession>

export function useStudySession(deck_ids: number[], ports: SessionPorts) {
  const prompts = useSessionPrompts()
  const active_card = useActiveCardRelay()
  const loadout = useLoadoutRelay()
  const payout_score = usePayoutScoreRelay()
  const score_header = usePlayRelay<BankPlay>()
  const card_score = usePlayRelay<SweepPlay>()
  const round_path = usePlayRelay<PathPlay>()
  const study_ports: StudyPorts = {
    ...ports,
    card: { fling: active_card.fling },
    score: { play: routeScore },
    path: { play: round_path.play },
    sfx: (id) => void emitSfx(id),
    prompts,
    covers: createImageWarmer()
  }
  const engine = createStudySession({ deck_ids }, study_ports)
  const initial = engine.getState()
  const state = shallowRef(initial)
  useVisibilityInputs(dispatch)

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

  function routeScore(score_play: ScorePlay) {
    if (score_play.beat === 'sweep') return card_score.play(score_play)

    score_header.play(score_play)
  }

  const handles: StudyHandles = {
    ...active_card.handles,
    ...loadout,
    ...payout_score,
    registerScoreHeader: score_header.register,
    unregisterScoreHeader: score_header.unregister,
    registerCardScore: card_score.register,
    unregisterCardScore: card_score.unregister,
    registerRoundPath: round_path.register,
    unregisterRoundPath: round_path.unregister
  }

  return { view, dispatch, handles }
}

function useVisibilityInputs(dispatch: (input: StudyInput) => void) {
  if (document.hidden) dispatchVisibility()

  document.addEventListener('visibilitychange', dispatchVisibility)
  onScopeDispose(() => document.removeEventListener('visibilitychange', dispatchVisibility))

  function dispatchVisibility() {
    dispatch({ type: document.hidden ? 'app-hidden' : 'app-shown' })
  }
}

function useActiveCardRelay() {
  const active_card_handle = shallowRef<ActiveCardHandle | null>(null)

  function registerActiveCard(handle: ActiveCardHandle) {
    active_card_handle.value = handle
  }

  function unregisterActiveCard(handle: ActiveCardHandle) {
    if (active_card_handle.value === handle) active_card_handle.value = null
  }

  function activeCardEl() {
    return active_card_handle.value?.el()
  }

  function fling(grade: Grade) {
    active_card_handle.value?.fling(grade)
  }

  const handles: ActiveCardHandles = { registerActiveCard, unregisterActiveCard, activeCardEl }

  return { fling, handles }
}

function useLoadoutRelay(): LoadoutHandles {
  const loadout = shallowRef<LoadoutHandle | null>(null)

  function registerLoadout(handle: LoadoutHandle) {
    loadout.value = handle
  }

  function unregisterLoadout(handle: LoadoutHandle) {
    if (loadout.value === handle) loadout.value = null
  }

  function fireLoadout(firings: readonly PayoutFiring[]): CardScoreSlot[] {
    return loadout.value?.fire(firings) ?? []
  }

  return { registerLoadout, unregisterLoadout, fireLoadout }
}

function usePlayRelay<P>() {
  const player = shallowRef<PlayHandle<P> | null>(null)
  const held = shallowRef<P | null>(null)

  function play(relayed: P) {
    if (player.value) return player.value.play(relayed)

    held.value = relayed
  }

  function register(handle: PlayHandle<P>) {
    const waiting = held.value

    player.value = handle
    held.value = null

    if (waiting) handle.play(waiting)
  }

  function unregister(handle: PlayHandle<P>) {
    if (player.value === handle) player.value = null
  }

  return { play, register, unregister }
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
