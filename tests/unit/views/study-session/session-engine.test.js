import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { createSessionRunner } from '@/views/study-session/session-engine'

const VARS = { card_id: 7, deck_id: 1, card: {}, log: {}, session_id: 's' }

function fakePorts() {
  const timers = []

  return {
    timers,
    ports: {
      api: {
        saveReview: vi.fn().mockResolvedValue('saved'),
        flushDeckReviews: vi.fn(),
        closeSession: vi.fn().mockResolvedValue(undefined)
      },
      storage: { write: vi.fn(), clear: vi.fn() },
      clock: {
        after: vi.fn((ms, fn) => {
          const timer = { ms, fn, cancelled: false }
          timers.push(timer)

          return () => (timer.cancelled = true)
        })
      },
      random: { next: vi.fn(() => 0.25) },
      rewards: { award: vi.fn() },
      notices: { saveFailed: vi.fn(), loadFailed: vi.fn() },
      host: { exit: vi.fn() }
    }
  }
}

function makeRunner() {
  const { ports, timers } = fakePorts()
  const dispatch = vi.fn()
  const retry = vi.fn()
  const runner = createSessionRunner(ports, { dispatch, retry })

  return { runner, ports, timers, dispatch, retry }
}

describe('save', () => {
  test('a confirmed save reports it settled as saved, without rolling', async () => {
    const { runner, ports, dispatch } = makeRunner()

    runner.run([{ kind: 'save', vars: VARS }])
    await flushPromises()

    expect(ports.api.saveReview).toHaveBeenCalledWith(VARS)
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'save-settled',
      card_id: 7,
      outcome: 'saved',
      roll: 0
    })
    expect(ports.random.next).not.toHaveBeenCalled()
  })

  test('a failed save reports it settled as failed with a rolled slot', async () => {
    const { runner, ports, dispatch } = makeRunner()
    ports.api.saveReview.mockResolvedValueOnce('failed')

    runner.run([{ kind: 'save', vars: VARS }])
    await flushPromises()

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'save-settled',
      card_id: 7,
      outcome: 'failed',
      roll: 0.25
    })
  })

  test('a save settling after dispose is dropped', async () => {
    const { runner, dispatch } = makeRunner()

    runner.run([{ kind: 'save', vars: VARS }])
    runner.dispose()
    await flushPromises()

    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('hold', () => {
  test('waits the held time, then reports the hold expired', () => {
    const { runner, timers, dispatch } = makeRunner()

    runner.run([{ kind: 'hold', ms: 1000 }])

    expect(timers.map((timer) => timer.ms)).toEqual([1000])
    expect(dispatch).not.toHaveBeenCalled()

    timers[0].fn()

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'hold-expired' })
  })

  test('dispose cancels a pending hold', () => {
    const { runner, timers } = makeRunner()

    runner.run([{ kind: 'hold', ms: 1000 }])
    runner.dispose()

    expect(timers[0].cancelled).toBe(true)
  })

  test('dispose leaves an expired hold alone', () => {
    const { runner, timers } = makeRunner()
    runner.run([{ kind: 'hold', ms: 1000 }])
    timers[0].fn()

    runner.dispose()

    expect(timers[0].cancelled).toBe(false)
  })
})

describe('close', () => {
  test('closes the session and reports it confirmed', async () => {
    const { runner, ports, dispatch } = makeRunner()

    runner.run([{ kind: 'close', session_id: 'sess-close' }])
    await flushPromises()

    expect(ports.api.closeSession).toHaveBeenCalledExactlyOnceWith('sess-close')
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'close-confirmed' })
  })

  test('a failed close reports nothing', async () => {
    const { runner, ports, dispatch } = makeRunner()
    ports.api.closeSession.mockRejectedValueOnce(new Error('offline'))

    runner.run([{ kind: 'close', session_id: 's' }])
    await flushPromises()

    expect(dispatch).not.toHaveBeenCalled()
  })

  test('a close confirming after dispose is dropped', async () => {
    const { runner, dispatch } = makeRunner()

    runner.run([{ kind: 'close', session_id: 's' }])
    runner.dispose()
    await flushPromises()

    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('port effects', () => {
  test('flush invalidates the given decks', () => {
    const { runner, ports } = makeRunner()

    runner.run([{ kind: 'flush', deck_ids: [3, 4] }])

    expect(ports.api.flushDeckReviews).toHaveBeenCalledWith([3, 4])
    expect(ports.api.closeSession).not.toHaveBeenCalled()
  })

  test('persist writes the snapshot', () => {
    const snapshot = { version: 2, queue: [1] }
    const { runner, ports } = makeRunner()

    runner.run([{ kind: 'persist', snapshot }])

    expect(ports.storage.write).toHaveBeenCalledExactlyOnceWith(snapshot)
  })

  test('clear-snapshot clears storage', () => {
    const { runner, ports } = makeRunner()

    runner.run([{ kind: 'clear-snapshot' }])

    expect(ports.storage.clear).toHaveBeenCalledOnce()
  })

  test('exit leaves through the host', () => {
    const { runner, ports } = makeRunner()

    runner.run([{ kind: 'exit' }])

    expect(ports.host.exit).toHaveBeenCalledOnce()
  })

  test('notify-save-failed shows the save notice', () => {
    const { runner, ports } = makeRunner()

    runner.run([{ kind: 'notify-save-failed', card_id: 1 }])

    expect(ports.notices.saveFailed).toHaveBeenCalledOnce()
  })

  test('notify-load-failed shows the load notice with the retry', () => {
    const { runner, ports, retry } = makeRunner()

    runner.run([{ kind: 'notify-load-failed' }])

    expect(ports.notices.loadFailed).toHaveBeenCalledExactlyOnceWith(retry)
  })

  test.each([
    [{ kind: 'award-pass-clip', count: 5, recover: false }],
    [{ kind: 'award-close-call', ordinal: 1, recover: true }],
    [{ kind: 'award-hot-streak', recover: false }]
  ])('hands %o to the rewards port without dispatching', (effect) => {
    const { runner, ports, dispatch } = makeRunner()

    runner.run([effect])

    expect(ports.rewards.award).toHaveBeenCalledExactlyOnceWith(effect)
    expect(dispatch).not.toHaveBeenCalled()
  })

  test('runs effects in order', () => {
    const { runner, ports } = makeRunner()
    const snapshot = { version: 2 }

    runner.run([{ kind: 'clear-snapshot' }, { kind: 'persist', snapshot }, { kind: 'exit' }])

    const order = [ports.storage.clear, ports.storage.write, ports.host.exit].map(
      (fn) => fn.mock.invocationCallOrder[0]
    )
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })
})
