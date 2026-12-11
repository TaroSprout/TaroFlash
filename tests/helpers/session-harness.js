import { vi } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { onMounted, onScopeDispose } from 'vue'
import { useSessionPorts } from '@/views/study-session/composables/use-session-ports'
import { createStudySession } from '@/views/study-session/shell/session-engine'
import { activeCardOf, recordOf } from '@/composables/study-session/session-progress'
import { mountComposable } from '@tests/helpers/mount-composable'

export function mountSession({ deck_ids, presented, rewards, adapt }) {
  let engine
  const exit = vi.fn()

  const app = mountComposable(() => {
    const real = useSessionPorts({ deck_ids, rewards, exit })
    const ports = {
      ...adapt(real),
      card: { fling: vi.fn() },
      score: { play: vi.fn() },
      sfx: vi.fn(),
      covers: { warm: vi.fn() }
    }
    engine = createStudySession({ deck_ids }, ports)
    presented.value = engine.getState()

    const unsubscribe = engine.subscribe((next) => (presented.value = next))
    onMounted(engine.open)
    onScopeDispose(() => {
      unsubscribe()
      engine.dispose()
    })
  })

  function dispatch(input) {
    engine?.dispatch(input)
  }

  function grade(rating) {
    dispatch({ type: 'intent', intent: { kind: 'grade', grade: rating } })
    dispatch({ type: 'fling-landed' })

    dispatch({ type: 'flip-in-done' })
  }

  function finishWith(rating) {
    const queued = recordOf(presented.value.session)?.queue.length ?? 0

    for (let served = 0; served < queued; served++) {
      if (!activeCardOf(presented.value.session)) return

      grade(rating)
    }
  }

  function finishWithClips() {
    finishWith(Rating.Good)
  }

  function finishWithoutClips() {
    finishWith(Rating.Again)
  }

  return { app, dispatch, grade, exit, finishWithClips, finishWithoutClips }
}
