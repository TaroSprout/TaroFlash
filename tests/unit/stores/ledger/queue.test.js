import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, effectScope, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada, useMutation } from '@pinia/colada'
import { flushPromises } from '@vue/test-utils'

const { shared, fetchPaperclipBalanceMock, sendMock } = vi.hoisted(() => ({
  shared: {},
  fetchPaperclipBalanceMock: vi.fn(),
  sendMock: vi.fn()
}))

vi.mock('@/api/rewards/db', () => ({
  fetchPaperclipBalance: fetchPaperclipBalanceMock,
  awardPaperclips: vi.fn()
}))

vi.mock('@/stores/session', async () => {
  const { createEventHook } = await import('@/utils/event-hook')
  shared.events = {
    signedIn: createEventHook(),
    signingOut: createEventHook(),
    reset: createEventHook(),
    newAccount: createEventHook()
  }
  shared.session = reactive({ user: undefined })

  return { sessionEvents: shared.events, useSessionStore: () => shared.session }
})

import { usePaperclipStore } from '@/stores/paperclips'
import { useLedgerQueue } from '@/stores/ledger'

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function total(entries) {
  return entries.reduce((sum, { amount }) => sum + amount, 0)
}

function fakeMutation(synced) {
  return useMutation({ mutation: sendMock, onSuccess: (_, { batch }) => synced(batch) })
}

describe('useLedgerQueue', () => {
  let app
  let scope
  let queue
  let paperclips
  let onReset

  function start(options = {}) {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    paperclips = usePaperclipStore()
    onReset = vi.fn()
    scope = effectScope()
    queue = app.runWithContext(() =>
      scope.run(() =>
        useLedgerQueue({
          mutation: fakeMutation,
          vars: (member_id, batch) => ({ member_id, batch }),
          pending: total,
          onReset,
          ...options
        })
      )
    )
  }

  async function settle() {
    await flushPromises()
    await flushPromises()
  }

  async function open(options) {
    start(options)
    await settle()
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    shared.session.user = { id: 'm1' }
    fetchPaperclipBalanceMock.mockReset().mockResolvedValue(4)
    sendMock.mockReset().mockResolvedValue(undefined)
  })

  afterEach(() => {
    scope?.stop()
    paperclips?.$dispose()
    app?.unmount()
    scope = undefined
    paperclips = undefined
    app = undefined
    vi.useRealTimers()
  })

  describe('enqueue', () => {
    test('sends the entry with the member id', async () => {
      await open()
      const entry = { amount: 1 }

      queue.enqueue(entry)
      await settle()

      expect(sendMock).toHaveBeenCalledOnce()
      expect(sendMock.mock.calls[0][0]).toEqual({ member_id: 'm1', batch: [entry] })
      expect(queue.unsynced.value).toEqual([])
    })

    test('synced removes entries by identity, keeping an equal-valued different entry', async () => {
      await open()
      const first = deferred()
      sendMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(deferred().promise)
      const sent = { amount: 1 }
      const twin = { amount: 1 }

      queue.enqueue(sent)
      queue.enqueue(twin)
      first.resolve()
      await settle()

      expect(queue.unsynced.value).toHaveLength(1)
      expect(queue.unsynced.value[0]).toBe(twin)
    })

    test('with no member, the send rejects so the entry stays queued and in doubt', async () => {
      await open()
      shared.session.user = undefined
      const entry = { amount: 1 }

      queue.enqueue(entry)
      await settle()

      expect(sendMock).not.toHaveBeenCalled()
      expect(queue.unsynced.value).toEqual([entry])
      expect(queue.in_flight()).toBe(true)
    })
  })

  describe('in_flight', () => {
    test('is true while sending and false after success', async () => {
      await open()
      const send = deferred()
      sendMock.mockReturnValueOnce(send.promise)

      queue.enqueue({ amount: 1 })
      await settle()
      expect(queue.in_flight()).toBe(true)

      send.resolve()
      await settle()

      expect(queue.in_flight()).toBe(false)
    })
  })

  describe('lane', () => {
    function second() {
      const otherSendMock = vi.fn().mockResolvedValue(undefined)
      const other = app.runWithContext(() =>
        scope.run(() =>
          useLedgerQueue({
            mutation: (synced) =>
              useMutation({
                mutation: otherSendMock,
                onSuccess: (_, { batch }) => synced(batch)
              }),
            vars: (member_id, batch) => ({ member_id, batch }),
            pending: total
          })
        )
      )

      return { other, otherSendMock }
    }

    test('holds a second queue send until the one in flight settles', async () => {
      await open()
      const { other, otherSendMock } = second()
      const send = deferred()
      sendMock.mockReturnValueOnce(send.promise)

      queue.enqueue({ amount: 1 })
      await settle()
      other.enqueue({ amount: 2 })
      await settle()

      expect(otherSendMock).not.toHaveBeenCalled()

      send.resolve()
      await settle()

      expect(otherSendMock).toHaveBeenCalledOnce()
    })

    test('moves on to the next send after one fails', async () => {
      await open()
      const { other, otherSendMock } = second()
      const send = deferred()
      sendMock.mockReturnValueOnce(send.promise)

      queue.enqueue({ amount: 1 })
      await settle()
      other.enqueue({ amount: 2 })
      send.reject(new Error('offline'))
      await settle()

      expect(otherSendMock).toHaveBeenCalledOnce()
    })
  })

  describe('contribution', () => {
    test('contributes the amount the custom pending reports', async () => {
      await open({ pending: (unsynced) => unsynced.length * 10 })
      sendMock.mockReturnValue(deferred().promise)

      queue.enqueue({ amount: 1 })

      expect(paperclips.balance).toBe(14)
    })

    test('contributes nothing without a pending', async () => {
      await open({ pending: undefined })
      sendMock.mockReturnValue(deferred().promise)

      queue.enqueue({ amount: 1 })

      expect(paperclips.balance).toBe(4)
    })

    test('stops contributing once disposed', async () => {
      await open()
      sendMock.mockReturnValue(deferred().promise)
      queue.enqueue({ amount: 1 })

      scope.stop()

      expect(paperclips.balance).toBe(4)
    })

    test('holds the balance refresh while sending', async () => {
      await open()
      const send = deferred()
      sendMock.mockReturnValueOnce(send.promise)
      queue.enqueue({ amount: 1 })

      shared.session.user = { id: 'm2' }
      await settle()
      expect(fetchPaperclipBalanceMock).toHaveBeenCalledOnce()

      send.resolve()
      await settle()

      expect(fetchPaperclipBalanceMock).toHaveBeenCalledTimes(2)
    })

    test('holds the balance refresh while a failed send waits to retry', async () => {
      await open()
      sendMock.mockRejectedValueOnce(new Error('offline'))
      queue.enqueue({ amount: 1 })
      await settle()

      shared.session.user = { id: 'm2' }
      await settle()

      expect(fetchPaperclipBalanceMock).toHaveBeenCalledOnce()
    })
  })

  describe('retries', () => {
    test('keeps the entry while a failed send waits to retry', async () => {
      await open()
      sendMock.mockRejectedValueOnce(new Error('offline'))
      const entry = { amount: 1 }

      queue.enqueue(entry)
      await settle()

      expect(queue.unsynced.value).toEqual([entry])
      expect(paperclips.balance).toBe(5)
    })

    test('resends the failed batch as-is after 2 seconds', async () => {
      await open()
      sendMock.mockRejectedValueOnce(new Error('offline'))
      queue.enqueue({ amount: 1 })
      await settle()

      await vi.advanceTimersByTimeAsync(2_000)
      await settle()

      const [[first], [second]] = sendMock.mock.calls
      expect(sendMock).toHaveBeenCalledTimes(2)
      expect(second).toEqual(first)
    })
  })

  describe('sign-out', () => {
    test('sends unsent entries before it resolves', async () => {
      await open()
      const send = deferred()
      sendMock.mockReturnValueOnce(send.promise)
      queue.enqueue({ amount: 1 })
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await settle()
      expect(done).not.toHaveBeenCalled()

      send.resolve()
      await settle()

      expect(done).toHaveBeenCalledOnce()
    })

    test('resolves without sending when nothing is unsent', async () => {
      await open()

      await shared.events.signingOut.emit()

      expect(sendMock).not.toHaveBeenCalled()
    })
  })

  describe('reset', () => {
    test('drops unsynced entries from the contributed pending', async () => {
      await open()
      sendMock.mockReturnValue(deferred().promise)
      queue.enqueue({ amount: 1 })

      shared.events.reset.emit()

      expect(queue.unsynced.value).toEqual([])
      expect(paperclips.balance).toBe(4)
    })

    test('runs onReset', async () => {
      await open()

      shared.events.reset.emit()

      expect(onReset).toHaveBeenCalledOnce()
    })

    test('a send in flight when it resets leaves nothing to retry', async () => {
      await open()
      const send = deferred()
      sendMock.mockReturnValueOnce(send.promise)
      queue.enqueue({ amount: 1 })

      shared.events.reset.emit()
      send.reject(new Error('offline'))
      await settle()
      await vi.advanceTimersByTimeAsync(60_000)
      await settle()

      expect(sendMock).toHaveBeenCalledOnce()
    })
  })
})
