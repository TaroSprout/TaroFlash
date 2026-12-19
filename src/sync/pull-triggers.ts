import type { MemberRunner } from './member-runner'
import type { RetryTarget } from './retry-policy'

export const PULL_INTERVAL_MS = 60_000

export function watchPullTriggers(
  pull: () => void,
  runner: Pick<MemberRunner, 'isFailed'>,
  target: RetryTarget
): () => void {
  const timer = setInterval(pull, PULL_INTERVAL_MS)
  document.addEventListener('visibilitychange', onVisibility)
  target.addEventListener('online', onReconnect)

  function onVisibility(): void {
    if (document.visibilityState === 'visible') pull()
  }

  function onReconnect(): void {
    if (!runner.isFailed()) pull()
  }

  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    target.removeEventListener('online', onReconnect)
  }
}
