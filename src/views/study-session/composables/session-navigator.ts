import { provide, type InjectionKey } from 'vue'
import { injectRequired } from '@/composables/inject-required'
import type { SessionIntent } from '../session-presenter'
import type { SummaryCategory } from '../session-summary/aggregate'
import type { UseSessionPresenter } from './use-session-presenter'

export type SessionNavigator = ReturnType<typeof useSessionNavigator>

const SessionNavigatorKey: InjectionKey<SessionNavigator> = Symbol('study-session.navigator')

export function useSessionNavigator(presenter: UseSessionPresenter) {
  function intend(intent: SessionIntent) {
    presenter.dispatch({ type: 'intent', intent })
  }

  return {
    position: presenter.position,
    can_edit: presenter.can_edit,
    editing: presenter.editing,
    is_selecting: presenter.is_selecting,
    open_category: presenter.open_category,
    summary_editing_card_id: presenter.summary_editing_card_id,
    openSettings: () => intend({ kind: 'open-settings' }),
    startEdit: () => intend({ kind: 'edit' }),
    stopEdit: () => intend({ kind: 'stop-edit' }),
    showStats: () => intend({ kind: 'show-stats' }),
    openCategory: (category: SummaryCategory) => intend({ kind: 'open-category', category }),
    closeCategory: () => intend({ kind: 'close-category' }),
    enterSelection: () => intend({ kind: 'enter-selection' }),
    exitSelection: () => intend({ kind: 'exit-selection' }),
    startSummaryEdit: (card_id: number) => intend({ kind: 'summary-edit', card_id }),
    back: () => intend({ kind: 'back' }),
    dismiss: () => intend({ kind: 'dismiss' }),
    leave: () => intend({ kind: 'leave' })
  }
}

export function provideSessionNavigator(navigator: SessionNavigator) {
  provide(SessionNavigatorKey, navigator)
}

export function useInjectedSessionNavigator(): SessionNavigator {
  return injectRequired(SessionNavigatorKey, 'No SessionNavigator provided above this component')
}
