import type { RetryTarget } from './retry-policy'

export const SYNC_INTERVAL_MS = 60_000

export function watchSyncTriggers(kick: () => void, target: RetryTarget): () => void {
  const timer = setInterval(kick, SYNC_INTERVAL_MS)
  document.addEventListener('visibilitychange', onVisibility)
  target.addEventListener('online', kick)

  function onVisibility(): void {
    if (document.visibilityState === 'visible') kick()
  }

  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    target.removeEventListener('online', kick)
  }
}
