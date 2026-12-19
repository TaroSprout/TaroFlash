import { createRetryTimer } from '@/utils/retry/backoff'

export type RetryTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>

export type RetryPolicy = {
  fail: () => void
  clear: () => void
  cancel: () => void
  follow: (member: string) => void
  isFailed: () => boolean
  stop: () => void
}

const RETRY_TRIGGERS: readonly string[] = ['online', 'focus']

export function createRetryPolicy(
  retry: () => void,
  target: RetryTarget = window,
  triggers: readonly string[] = RETRY_TRIGGERS
): RetryPolicy {
  const timer = createRetryTimer(retry)

  let failed = false
  let last_member: string | null = null

  for (const trigger of triggers) target.addEventListener(trigger, retryNow)

  function fail(): void {
    failed = true
    timer.schedule()
  }

  function clear(): void {
    failed = false
    timer.reset()
  }

  function follow(member: string): void {
    if (member !== last_member) clear()

    last_member = member
    timer.cancel()
  }

  function isFailed(): boolean {
    return failed
  }

  function retryNow(): void {
    if (failed) retry()
  }

  function stop(): void {
    for (const trigger of triggers) target.removeEventListener(trigger, retryNow)

    timer.cancel()
  }

  return { fail, clear, cancel: timer.cancel, follow, isFailed, stop }
}
