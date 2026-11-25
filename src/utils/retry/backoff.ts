const FIRST_RETRY_MS = 2_000
const MAX_RETRY_MS = 60_000

export type RetryTimer = {
  schedule: () => void
  cancel: () => void
  reset: () => void
}

export function createRetryTimer(retry: () => void): RetryTimer {
  let delay_ms = FIRST_RETRY_MS
  let timer: ReturnType<typeof setTimeout> | undefined

  function schedule(): void {
    cancel()
    timer = setTimeout(retry, delay_ms)
    delay_ms = Math.min(delay_ms * 2, MAX_RETRY_MS)
  }

  function cancel(): void {
    clearTimeout(timer)
    timer = undefined
  }

  function reset(): void {
    cancel()
    delay_ms = FIRST_RETRY_MS
  }

  return { schedule, cancel, reset }
}
