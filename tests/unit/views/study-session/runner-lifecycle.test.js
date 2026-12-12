import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { createSessionLifecycle } from '@/views/study-session/shell/runner-lifecycle'

function makeLifecycle({ closeSession = vi.fn().mockResolvedValue(undefined) } = {}) {
  const timers = []
  const ports = {
    api: { closeSession },
    clock: {
      after: vi.fn((ms, fn) => {
        const timer = { ms, fn, cancelled: false }
        timers.push(timer)

        return () => (timer.cancelled = true)
      })
    },
    rewards: { settled: vi.fn().mockResolvedValue(undefined) }
  }
  const report = vi.fn()
  const lifecycle = createSessionLifecycle(ports, report)

  return { ports, report, lifecycle, timers }
}

describe('createSessionLifecycle', () => {
  test('a hold reports its expiry once the clock fires', () => {
    const { lifecycle, report, timers } = makeLifecycle()

    lifecycle.hold(1000)
    timers[0].fn()

    expect(timers[0].ms).toBe(1000)
    expect(report).toHaveBeenCalledExactlyOnceWith({ type: 'hold-expired' })
  })

  test('dispose cancels a pending hold', () => {
    const { lifecycle, timers } = makeLifecycle()

    lifecycle.hold(1000)
    lifecycle.dispose()

    expect(timers[0].cancelled).toBe(true)
  })

  test('dispose leaves an expired hold alone', () => {
    const { lifecycle, timers } = makeLifecycle()

    lifecycle.hold(1000)
    timers[0].fn()
    lifecycle.dispose()

    expect(timers[0].cancelled).toBe(false)
  })

  test('a close reports once the api confirms it', async () => {
    const { lifecycle, report, ports } = makeLifecycle()

    lifecycle.close('s1')
    await flushPromises()

    expect(ports.api.closeSession).toHaveBeenCalledExactlyOnceWith('s1')
    expect(report).toHaveBeenCalledExactlyOnceWith({ type: 'close-confirmed', session_id: 's1' })
  })

  test('a failed close reports nothing', async () => {
    const closeSession = vi.fn().mockRejectedValue(new Error('offline'))
    const { lifecycle, report } = makeLifecycle({ closeSession })

    lifecycle.close('s1')
    await flushPromises()

    expect(report).not.toHaveBeenCalled()
  })

  test('a retry reports the retry', () => {
    const { lifecycle, report } = makeLifecycle()

    lifecycle.retry()

    expect(report).toHaveBeenCalledExactlyOnceWith({ type: 'retried' })
  })

  test('awaiting the loadout reports once the rewards port settles it', async () => {
    const { lifecycle, report, ports } = makeLifecycle()

    lifecycle.awaitLoadout()
    await flushPromises()

    expect(ports.rewards.settled).toHaveBeenCalledOnce()
    expect(report).toHaveBeenCalledExactlyOnceWith({ type: 'loadout-settled' })
  })
})
