import {
  computed,
  inject,
  provide,
  shallowRef,
  toValue,
  type InjectionKey,
  type MaybeRefOrGetter
} from 'vue'
import {
  PAYOUT_VIEW,
  backFrom,
  browsingFrom,
  categoryFrom,
  categoryModeOf,
  closeCategoryFrom,
  composePosition,
  dismissFrom,
  editCardOf,
  editFrom,
  isBareStudying,
  openCategoryOf,
  selectingFrom,
  settingsFrom,
  statsFrom,
  stopEditFrom,
  summaryEditCardOf,
  summaryEditFrom,
  type NavStep,
  type SessionPosition,
  type StudyOverlay,
  type SummaryView
} from '../session-position'
import type { SessionState } from '../session-progress'
import type { SummaryCategory } from '../session-summary/aggregate'

type SessionNavigatorDeps = {
  state: MaybeRefOrGetter<SessionState>
  active_card_id: MaybeRefOrGetter<number | undefined>
  loading: MaybeRefOrGetter<boolean>
  reviewed_count: MaybeRefOrGetter<number>
  stop: () => void
  exit: () => void
}

type StepFrom = (position: SessionPosition) => NavStep | null

export type SessionNavigator = ReturnType<typeof useSessionNavigator>

const SessionNavigatorKey: InjectionKey<SessionNavigator> = Symbol('study-session.navigator')

export function useSessionNavigator(deps: SessionNavigatorDeps) {
  const overlay = shallowRef<StudyOverlay | null>(null)
  const view = shallowRef<SummaryView>(PAYOUT_VIEW)

  const position = computed<SessionPosition>(() => {
    const state = toValue(deps.state)
    const active_card_id = toValue(deps.active_card_id)

    return composePosition(state, overlay.value, view.value, active_card_id)
  })
  const can_edit = computed(() => !toValue(deps.loading) && isBareStudying(position.value))
  const editing = computed(() => editCardOf(position.value) !== undefined)
  const is_selecting = computed(() => categoryModeOf(position.value) === 'selecting')
  const open_category = computed(() => openCategoryOf(position.value))
  const summary_editing_card_id = computed(() => summaryEditCardOf(position.value))

  function go(stepFrom: StepFrom) {
    const step = stepFrom(position.value)

    if (!step) return
    if ('leave' in step) return leave()
    if ('exit' in step) return deps.exit()
    if ('view' in step) {
      view.value = step.view
      return
    }

    overlay.value = step.overlay
  }

  function startEdit() {
    const active_card_id = toValue(deps.active_card_id)

    go((at) => editFrom(at, active_card_id))
  }

  function leave() {
    const mid_study = position.value.phase === 'study' && position.value.stage === 'studying'

    if (mid_study && toValue(deps.reviewed_count) > 0) deps.stop()
    else deps.exit()
  }

  return {
    position,
    can_edit,
    editing,
    is_selecting,
    open_category,
    summary_editing_card_id,
    openSettings: () => go(settingsFrom),
    startEdit,
    stopEdit: () => go(stopEditFrom),
    showStats: () => go(statsFrom),
    openCategory: (category: SummaryCategory) => go((at) => categoryFrom(at, category)),
    closeCategory: () => go(closeCategoryFrom),
    enterSelection: () => go(selectingFrom),
    exitSelection: () => go(browsingFrom),
    startSummaryEdit: (card_id: number) => go((at) => summaryEditFrom(at, card_id)),
    back: () => go(backFrom),
    dismiss: () => go(dismissFrom),
    leave
  }
}

export function provideSessionNavigator(navigator: SessionNavigator) {
  provide(SessionNavigatorKey, navigator)
}

export function useInjectedSessionNavigator(): SessionNavigator {
  const navigator = inject(SessionNavigatorKey)

  if (!navigator) throw new Error('No SessionNavigator provided above this component')

  return navigator
}
