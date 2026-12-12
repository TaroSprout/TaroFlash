import type { SessionPorts } from './session-ports'
import type { SessionSettlement } from '../machine/machine-types'

export type SessionLifecycle = {
  hold: (ms: number) => void
  close: (session_id: string) => void
  retry: () => void
  awaitLoadout: () => void
  dispose: () => void
}

export function createSessionLifecycle(
  ports: SessionPorts,
  report: (event: SessionSettlement) => void
): SessionLifecycle {
  const cancels = new Set<() => void>()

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
      .then(() => report({ type: 'close-confirmed', session_id }))
      .catch(() => undefined)
  }

  function retry() {
    report({ type: 'retried' })
  }

  function awaitLoadout() {
    void ports.rewards.settled().then(() => report({ type: 'loadout-settled' }))
  }

  function dispose() {
    for (const cancel of cancels) cancel()
    cancels.clear()
  }

  return { hold, close, retry, awaitLoadout, dispose }
}
