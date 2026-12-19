import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createRetryPolicy } from '@/sync'

let retry
let target
let policy

beforeEach(() => {
  vi.useFakeTimers()
  retry = vi.fn()
  target = new EventTarget()
  policy = createRetryPolicy(retry, target)
})

afterEach(() => {
  policy.stop()
  vi.useRealTimers()
})

describe('createRetryPolicy', () => {
  test('a failure retries after 2s, then backs off to 4s', () => {
    policy.fail()
    vi.advanceTimersByTime(1999)
    expect(retry).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(retry).toHaveBeenCalledTimes(1)

    policy.fail()
    vi.advanceTimersByTime(3999)
    expect(retry).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(retry).toHaveBeenCalledTimes(2)
  })

  test('the backoff caps at 60s', () => {
    for (let attempt = 0; attempt < 8; attempt++) {
      policy.fail()
      vi.runOnlyPendingTimers()
    }
    retry.mockClear()

    policy.fail()
    vi.advanceTimersByTime(59_999)
    expect(retry).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(retry).toHaveBeenCalledOnce()
  })

  test('clearing cancels the pending retry and resets the delay to 2s', () => {
    policy.fail()
    vi.runOnlyPendingTimers()
    policy.fail()
    policy.clear()
    vi.advanceTimersByTime(10_000)
    expect(retry).toHaveBeenCalledTimes(1)

    policy.fail()
    vi.advanceTimersByTime(2000)
    expect(retry).toHaveBeenCalledTimes(2)
  })

  test('cancelling drops the pending retry but keeps the delay', () => {
    policy.fail()
    vi.runOnlyPendingTimers()
    policy.fail()
    policy.cancel()
    vi.advanceTimersByTime(10_000)
    expect(retry).toHaveBeenCalledTimes(1)

    policy.fail()
    vi.advanceTimersByTime(7999)
    expect(retry).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(retry).toHaveBeenCalledTimes(2)
  })

  test('online and focus retry only after a failure', () => {
    target.dispatchEvent(new Event('online'))
    target.dispatchEvent(new Event('focus'))
    expect(retry).not.toHaveBeenCalled()

    policy.fail()
    target.dispatchEvent(new Event('online'))
    target.dispatchEvent(new Event('focus'))
    expect(retry).toHaveBeenCalledTimes(2)

    policy.clear()
    target.dispatchEvent(new Event('online'))
    expect(retry).toHaveBeenCalledTimes(2)
  })

  test('with no triggers, online and focus never retry', () => {
    const quiet_retry = vi.fn()
    const quiet = createRetryPolicy(quiet_retry, target, [])

    quiet.fail()
    target.dispatchEvent(new Event('online'))
    target.dispatchEvent(new Event('focus'))
    quiet.stop()

    expect(quiet_retry).not.toHaveBeenCalled()
  })

  test('reports whether the last outcome was a failure', () => {
    expect(policy.isFailed()).toBe(false)

    policy.fail()
    expect(policy.isFailed()).toBe(true)

    policy.clear()
    expect(policy.isFailed()).toBe(false)
  })

  test('following the same member keeps the failure but drops the pending retry', () => {
    policy.follow('member-a')
    policy.fail()
    policy.follow('member-a')
    vi.advanceTimersByTime(10_000)

    expect(retry).not.toHaveBeenCalled()
    expect(policy.isFailed()).toBe(true)
  })

  test('following a new member clears the failure and resets the delay to 2s', () => {
    policy.follow('member-a')
    policy.fail()
    vi.runOnlyPendingTimers()
    policy.fail()
    policy.follow('member-b')
    expect(policy.isFailed()).toBe(false)

    policy.fail()
    vi.advanceTimersByTime(2000)
    expect(retry).toHaveBeenCalledTimes(2)
  })

  test('stopping drops the listeners and the pending retry', () => {
    policy.fail()
    policy.stop()

    target.dispatchEvent(new Event('online'))
    vi.advanceTimersByTime(60_000)

    expect(retry).not.toHaveBeenCalled()
  })
})
