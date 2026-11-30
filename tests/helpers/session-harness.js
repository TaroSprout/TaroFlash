import { vi } from 'vite-plus/test'
import { onMounted, onScopeDispose } from 'vue'
import { useSessionPorts } from '@/views/study-session/composables/use-session-ports'
import { createStudySession } from '@/views/study-session/session-engine'
import { createSessionPresenter } from '@/views/study-session/presenter-shell'
import { viewOf } from '@/views/study-session/presenter-view'
import { mountComposable } from '@tests/helpers/mount-composable'

export function mountSession({ deck_ids, presented, rewards, adapt }) {
  let presenter

  const app = mountComposable(() => {
    const real = useSessionPorts({ deck_ids, ordering: () => 'sequential', rewards, exit: vi.fn() })
    const ports = adapt(real)
    const engine = createStudySession({ deck_ids }, ports)
    presenter = createSessionPresenter(engine, {
      session: engine.dispatch,
      fling: vi.fn(),
      sfx: vi.fn(),
      clock: ports.clock
    })
    presented.value = presenter.getState()

    const unsubscribe = presenter.subscribe((next) => (presented.value = next))
    onMounted(() => presenter.dispatch({ type: 'intent', intent: { kind: 'open' } }))
    onScopeDispose(() => {
      unsubscribe()
      presenter.dispose()
      engine.dispose()
    })
  })

  function dispatch(input) {
    presenter?.dispatch(input)
  }

  function grade(rating) {
    const card_id = viewOf(presented.value).active_card?.id

    dispatch({ type: 'fling-started', card_id, grade: rating })
    dispatch({ type: 'fling-landed' })

    while (viewOf(presented.value).announcement) dispatch({ type: 'announcement-settled' })

    dispatch({ type: 'flip-in-done' })
  }

  return { app, dispatch, grade }
}
