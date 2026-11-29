import { isAwardEffect } from './session-rewards'
import type { SaveReviewVars } from '@/api/reviews'
import type { SessionPorts } from './session-ports'
import type { SessionEvent, StudyEffect } from './study-session'

type SessionRunnerInputs = {
  dispatch: (event: SessionEvent) => void
  retry: () => void
}

export type SessionRunner = {
  run: (effects: readonly StudyEffect[]) => void
  dispose: () => void
}

export function createSessionRunner(
  ports: SessionPorts,
  { dispatch, retry }: SessionRunnerInputs
): SessionRunner {
  const cancels = new Set<() => void>()
  let disposed = false

  function run(effects: readonly StudyEffect[]) {
    for (const effect of effects) runEffect(effect)
  }

  function runEffect(effect: StudyEffect) {
    if (isAwardEffect(effect)) return ports.rewards.award(effect)
    if (effect.kind === 'save') return save(effect.vars)
    if (effect.kind === 'notify-save-failed') return ports.notices.saveFailed()
    if (effect.kind === 'hold') return hold(effect.ms)
    if (effect.kind === 'flush') return ports.api.flushDeckReviews(effect.deck_ids)
    if (effect.kind === 'close') return close(effect.session_id)
    if (effect.kind === 'persist') return ports.storage.write(effect.snapshot)
    if (effect.kind === 'clear-snapshot') return ports.storage.clear()
    if (effect.kind === 'notify-load-failed') return ports.notices.loadFailed(retry)
    if (effect.kind === 'exit') return ports.host.exit()
  }

  function save(vars: SaveReviewVars) {
    ports.api.saveReview(vars).then((outcome) => {
      const roll = outcome === 'failed' ? ports.random.next() : 0

      report({ type: 'save-settled', card_id: vars.card_id, outcome, roll })
    })
  }

  function hold(ms: number) {
    const cancel = ports.clock.after(ms, () => {
      cancels.delete(cancel)
      report({ type: 'hold-expired' })
    })

    cancels.add(cancel)
  }

  function close(session_id: string) {
    ports.api
      .closeSession(session_id)
      .then(() => report({ type: 'close-confirmed' }))
      .catch(() => undefined)
  }

  function report(event: SessionEvent) {
    if (!disposed) dispatch(event)
  }

  function dispose() {
    disposed = true
    for (const cancel of cancels) cancel()
    cancels.clear()
  }

  return { run, dispose }
}
