import { createRetryTimer } from '@/utils/retry/backoff'

export type RetryTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>

export type RetryPolicy = {
  fail: () => void
  clear: () => void
  cancel: () => void
  stop: () => void
}

const RETRY_TRIGGERS = ['online', 'focus'] as const

export function createRetryPolicy(retry: () => void, target: RetryTarget = window): RetryPolicy {
  const timer = createRetryTimer(retry)

  let failed = false

  for (const trigger of RETRY_TRIGGERS) target.addEventListener(trigger, retryNow)

  function fail(): void {
    failed = true
    timer.schedule()
  }

  function clear(): void {
    failed = false
    timer.reset()
  }

  function retryNow(): void {
    if (failed) retry()
  }

  function stop(): void {
    for (const trigger of RETRY_TRIGGERS) target.removeEventListener(trigger, retryNow)

    timer.cancel()
  }

  return { fail, clear, cancel: timer.cancel, stop }
}
