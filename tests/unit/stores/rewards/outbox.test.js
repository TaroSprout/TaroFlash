import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { useRewardOutbox } from '@/stores/rewards/outbox'
import { createSessionToken } from '@/stores/rewards/session'
import { buildList } from '@tests/helpers/pluck'

function awardsNamed(count, from = 0) {
  return buildList(count, (n) => ({ key: 'study.card_passed', occasion: `e${n}`, amount: 1 }), from)
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function ids(batch) {
  return batch.map(({ occasion }) => occasion)
}

describe('useRewardOutbox', () => {
  let scope
  let token
  let queue
  let send
  let outbox

  function confirmed(batch) {
    const sent = new Set(ids(batch))
    queue = queue.filter(({ occasion }) => !sent.has(occasion))
  }

  function build(sender) {
    send = vi.fn(sender)
    outbox = scope.run(() => useRewardOutbox({ unsent: () => queue, send, session: token.signal }))
  }

  beforeEach(() => {
    vi.useFakeTimers()
    scope = effectScope()
    token = createSessionToken()
    queue = []
  })

  afterEach(() => {
    scope.stop()
    vi.useRealTimers()
  })

  test('sends at most 100 awards, then the rest in the next send', async () => {
    queue = awardsNamed(250)
    build(async (batch) => confirmed(batch))

    await outbox.flush()
    await flushPromises()

    expect(send.mock.calls.map(([batch]) => batch.length)).toEqual([100, 100, 50])
  })

  test('awards added during a send go in the next one', async () => {
    queue = awardsNamed(2)
    const first = deferred()
    build((batch) => {
      if (send.mock.calls.length === 1) return first.promise.then(() => confirmed(batch))
      confirmed(batch)
      return Promise.resolve()
    })

    const flushing = outbox.flush()
    queue = [...queue, ...awardsNamed(1, 2)]
    first.resolve()
    await flushing
    await flushPromises()

    expect(send.mock.calls.map(([batch]) => ids(batch))).toEqual([['e0', 'e1'], ['e2']])
  })

  test('shares one in-flight send between concurrent flushes', async () => {
    queue = awardsNamed(1)
    const pending = deferred()
    build(() => pending.promise.then(() => confirmed(queue)))

    outbox.flush()
    outbox.flush()
    pending.resolve()
    await flushPromises()

    expect(send).toHaveBeenCalledTimes(1)
  })

  test('sends nothing for an empty queue', async () => {
    build(async () => {})

    await outbox.flush()

    expect(send).not.toHaveBeenCalled()
  })

  test('resends a failed batch as-is before newer awards', async () => {
    queue = awardsNamed(2)
    build(async (batch) => {
      if (send.mock.calls.length === 1) throw new Error('offline')
      confirmed(batch)
    })

    await outbox.flush()
    queue = [...queue, ...awardsNamed(1, 2)]
    await vi.advanceTimersByTimeAsync(2_000)
    await flushPromises()

    expect(send.mock.calls.map(([batch]) => ids(batch))).toEqual([
      ['e0', 'e1'],
      ['e0', 'e1'],
      ['e2']
    ])
  })

  test('retries after 2, 4, then 8 seconds while sends keep failing', async () => {
    queue = awardsNamed(1)
    build(async () => {
      throw new Error('offline')
    })

    await outbox.flush()
    expect(send).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1_999)
    expect(send).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(send).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(3_999)
    expect(send).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(send).toHaveBeenCalledTimes(3)

    await vi.advanceTimersByTimeAsync(8_000)
    expect(send).toHaveBeenCalledTimes(4)
  })

  test('a successful send resets the backoff to 2 seconds', async () => {
    queue = awardsNamed(1)
    build(async (batch) => {
      if (send.mock.calls.length <= 2) throw new Error('offline')
      confirmed(batch)
    })

    await outbox.flush()
    await vi.advanceTimersByTimeAsync(2_000)
    await vi.advanceTimersByTimeAsync(4_000)
    expect(send).toHaveBeenCalledTimes(3)

    queue = awardsNamed(1, 5)
    send.mockImplementation(async () => {
      throw new Error('offline again')
    })
    await outbox.flush()
    await vi.advanceTimersByTimeAsync(2_000)

    expect(send).toHaveBeenCalledTimes(5)
  })

  test.each(['online', 'focus'])('retries a failed batch at once on %s', async (trigger) => {
    queue = awardsNamed(1)
    build(async (batch) => {
      if (send.mock.calls.length === 1) throw new Error('offline')
      confirmed(batch)
    })
    await outbox.flush()

    window.dispatchEvent(new Event(trigger))
    await flushPromises()

    expect(send).toHaveBeenCalledTimes(2)
  })

  test('online and focus do nothing when no send has failed', async () => {
    queue = awardsNamed(1)
    build(async () => {})

    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('focus'))
    await flushPromises()

    expect(send).not.toHaveBeenCalled()
  })

  test('a flush for a new award retries at once and cancels the scheduled retry', async () => {
    queue = awardsNamed(1)
    const retry = deferred()
    build(async (batch) => {
      if (send.mock.calls.length === 1) throw new Error('offline')
      await retry.promise
      confirmed(batch)
    })
    await outbox.flush()

    const flushing = outbox.flush()
    expect(send).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(0)

    retry.resolve()
    await flushing
    await vi.advanceTimersByTimeAsync(60_000)

    expect(send).toHaveBeenCalledTimes(2)
  })

  test('stops listening for online and focus once its scope is disposed', async () => {
    queue = awardsNamed(1)
    build(async () => {
      throw new Error('offline')
    })
    await outbox.flush()
    scope.stop()

    window.dispatchEvent(new Event('online'))
    await flushPromises()

    expect(send).toHaveBeenCalledTimes(1)
  })

  describe('in_doubt', () => {
    test('is false before any send', () => {
      build(async () => {})

      expect(outbox.in_doubt.value).toBe(false)
    })

    test('is true while a failed batch waits to retry', async () => {
      queue = awardsNamed(1)
      build(async () => {
        throw new Error('offline')
      })

      await outbox.flush()

      expect(outbox.in_doubt.value).toBe(true)
    })

    test('is false again once the retry succeeds', async () => {
      queue = awardsNamed(1)
      build(async (batch) => {
        if (send.mock.calls.length === 1) throw new Error('offline')
        confirmed(batch)
      })
      await outbox.flush()

      await vi.advanceTimersByTimeAsync(2_000)

      expect(outbox.in_doubt.value).toBe(false)
    })

    test('is false after a reset', async () => {
      queue = awardsNamed(1)
      build(async () => {
        throw new Error('offline')
      })
      await outbox.flush()

      outbox.reset()

      expect(outbox.in_doubt.value).toBe(false)
    })
  })

  describe('drain', () => {
    test('resolves at once when nothing is unsent', async () => {
      build(async () => {})

      await outbox.drain()

      expect(send).not.toHaveBeenCalled()
    })

    test('resolves once every unsent award has been sent', async () => {
      queue = awardsNamed(150)
      build(async (batch) => confirmed(batch))

      await outbox.drain()

      expect(queue).toEqual([])
      expect(send).toHaveBeenCalledTimes(2)
    })

    test('resolves when a send fails, leaving the retry scheduled', async () => {
      queue = awardsNamed(1)
      build(async () => {
        throw new Error('offline')
      })

      await outbox.drain()

      expect(send).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(2_000)
      expect(send).toHaveBeenCalledTimes(2)
    })
  })

  describe('reset', () => {
    test('drops the failed batch and its scheduled retry', async () => {
      queue = awardsNamed(1)
      build(async () => {
        throw new Error('offline')
      })
      await outbox.flush()

      outbox.reset()
      queue = []
      await vi.advanceTimersByTimeAsync(60_000)
      window.dispatchEvent(new Event('online'))
      await flushPromises()

      expect(send).toHaveBeenCalledTimes(1)
    })

    test('releases a waiting drain', async () => {
      queue = awardsNamed(1)
      const pending = deferred()
      build(() => pending.promise)
      const drained = vi.fn()

      outbox.drain().then(drained)
      await flushPromises()
      expect(drained).not.toHaveBeenCalled()

      outbox.reset()
      await flushPromises()

      expect(drained).toHaveBeenCalledOnce()
    })

    test('a send that settles after a reset does not schedule a retry or resend', async () => {
      queue = awardsNamed(1)
      const pending = deferred()
      build(() => pending.promise)
      outbox.flush()
      await flushPromises()

      token.renew()
      outbox.reset()
      queue = []
      pending.reject(new Error('offline'))
      await vi.advanceTimersByTimeAsync(60_000)

      expect(send).toHaveBeenCalledTimes(1)
    })

    test('lets a fresh send start after a reset mid-send', async () => {
      queue = awardsNamed(1)
      const pending = deferred()
      build((batch) =>
        send.mock.calls.length === 1 ? pending.promise : (confirmed(batch), Promise.resolve())
      )
      outbox.flush()
      await flushPromises()

      token.renew()
      outbox.reset()
      queue = awardsNamed(1, 7)
      await outbox.flush()

      expect(send.mock.calls.map(([batch]) => ids(batch))).toEqual([['e0'], ['e7']])
    })
  })
})
