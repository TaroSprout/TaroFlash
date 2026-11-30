import { vi } from 'vite-plus/test'
import { onMounted, onScopeDispose } from 'vue'
import { useSessionPorts } from '@/views/study-session/composables/use-session-ports'
import { createStudySession } from '@/views/study-session/session-engine'
import { createSessionPresenter } from '@/views/study-session/presenter-shell'
import { mountComposable } from '@tests/helpers/mount-composable'

export function mountSession({ deck_ids, presented, award, rewarding, adapt }) {
  let dispatch

  const app = mountComposable(() => {
    const real = useSessionPorts({ deck_ids, ordering: () => 'sequential', award, exit: vi.fn() })
    const ports = adapt(real)
    const engine = createStudySession({ deck_ids }, ports)
    const presenter = createSessionPresenter(engine, {
      session: engine.dispatch,
      fling: vi.fn(),
      sfx: vi.fn(),
      rewarding,
      clock: ports.clock
    })
    presented.value = presenter.getState()
    dispatch = engine.dispatch

    const unsubscribe = presenter.subscribe((next) => (presented.value = next))
    onMounted(() => presenter.dispatch({ type: 'intent', intent: { kind: 'open' } }))
    onScopeDispose(() => {
      unsubscribe()
      presenter.dispose()
      engine.dispose()
    })
  })

  return { app, dispatch: (command) => dispatch?.(command) }
}
