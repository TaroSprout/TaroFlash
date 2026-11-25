import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createRetryTimer } from '@/utils/retry/backoff'

describe('createRetryTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  test('first retry fires after 2 seconds, not before', () => {
    const retry = vi.fn()
    createRetryTimer(retry).schedule()

    vi.advanceTimersByTime(1_999)
    expect(retry).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(retry).toHaveBeenCalledOnce()
  })

  test('each further schedule doubles the wait', () => {
    const retry = vi.fn()
    const timer = createRetryTimer(retry)

    timer.schedule()
    vi.advanceTimersByTime(2_000)
    timer.schedule()
    vi.advanceTimersByTime(3_999)
    expect(retry).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    expect(retry).toHaveBeenCalledTimes(2)

    timer.schedule()
    vi.advanceTimersByTime(8_000)
    expect(retry).toHaveBeenCalledTimes(3)
  })

  test('the wait stops growing at 60 seconds', () => {
    const retry = vi.fn()
    const timer = createRetryTimer(retry)

    for (let i = 0; i < 8; i++) {
      timer.schedule()
      vi.advanceTimersByTime(60_000)
    }
    retry.mockClear()

    timer.schedule()
    vi.advanceTimersByTime(59_999)
    expect(retry).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(retry).toHaveBeenCalledOnce()
  })

  test('reset returns the wait to 2 seconds and drops a pending retry', () => {
    const retry = vi.fn()
    const timer = createRetryTimer(retry)
    timer.schedule()
    vi.advanceTimersByTime(2_000)
    timer.schedule()

    timer.reset()
    vi.advanceTimersByTime(10_000)
    expect(retry).toHaveBeenCalledTimes(1)

    timer.schedule()
    vi.advanceTimersByTime(2_000)
    expect(retry).toHaveBeenCalledTimes(2)
  })

  test('cancel drops a pending retry without resetting the wait', () => {
    const retry = vi.fn()
    const timer = createRetryTimer(retry)
    timer.schedule()

    timer.cancel()
    vi.advanceTimersByTime(10_000)
    expect(retry).not.toHaveBeenCalled()

    timer.schedule()
    vi.advanceTimersByTime(3_999)
    expect(retry).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(retry).toHaveBeenCalledOnce()
  })

  test('scheduling again replaces the pending retry', () => {
    const retry = vi.fn()
    const timer = createRetryTimer(retry)

    timer.schedule()
    timer.schedule()
    vi.advanceTimersByTime(60_000)

    expect(retry).toHaveBeenCalledOnce()
  })
})
