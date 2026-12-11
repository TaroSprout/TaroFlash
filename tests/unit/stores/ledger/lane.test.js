import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { reactive } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { buildList } from '@tests/helpers/pluck'

const { shared, sendMock } = vi.hoisted(() => ({
  shared: {},
  sendMock: vi.fn()
}))

vi.mock('@/api/ledger/db', () => ({ sendLedgerRun: sendMock }))

vi.mock('@/stores/session', async () => {
  const { createEventHook } = await import('@/utils/event-hook')
  shared.events = {
    signedIn: createEventHook(),
    signingOut: createEventHook(),
    reset: createEventHook(),
    newAccount: createEventHook()
  }
  shared.session = reactive({ user: undefined, ensureResolved: async () => true })

  return { sessionEvents: shared.events, useSessionStore: () => shared.session }
})

import { awardOp } from '@/stores/ledger'
import { ledgerDomain } from '@/stores/ledger/domain'
import { parseOp } from '@/stores/ledger/op-builders'
import { useSyncEngine } from '@/stores/sync'
import { webStorage } from '@/stores/sync/device-storage'
import { createOutbox } from '@/stores/sync/outbox'
import { clearDeviceStorage, trackDeviceStorage } from '@tests/helpers/device-storage'

const { add: addToOutbox, read: readOutbox } = createOutbox('ledger', parseOp, webStorage)

function award(n) {
  return awardOp({ key: 'study.score_ladder', occasion: `e${n}`, amount: 1 })
}

function awards(count, from = 0) {
  return buildList(count, award, from)
}

function sentOccasions() {
  return sendMock.mock.calls.map(([request]) => request.awards.map(({ occasion }) => occasion))
}

async function persist(member_id, ops) {
  for (const op of ops) await addToOutbox(member_id, op)
}

function failOnce() {
  sendMock.mockRejectedValueOnce(new Error('offline'))
}

describe('ledger lane', () => {
  let scope
  let queue
  let adopt
  let refetch
  let storage

  function start() {
    adopt = vi.fn()
    refetch = vi.fn()
    setActivePinia(createPinia())
    const engine = useSyncEngine()
    const lane = engine.register(ledgerDomain(adopt))
    lane.resynced.on(refetch)
    scope = { stop: () => engine.$dispose() }
    queue = { enqueue: lane.save, in_flight: lane.in_flight, ops: lane.ops }
  }

  function settle() {
    return storage.settled()
  }

  function otherTabWrote(member_id) {
    return storage.otherTabWrote(`ledger-outbox:${member_id}:x`)
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    await clearDeviceStorage()
    storage = trackDeviceStorage()
    shared.session.user = { id: 'm1' }
    shared.session.ensureResolved = async () => true
    sendMock.mockReset().mockResolvedValue({})
  })

  afterEach(async () => {
    await storage.settled()
    scope?.stop()
    scope = undefined
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  test('sends at most 100 awards, then the rest in the next send', async () => {
    await persist('m1', awards(250))
    start()
    await settle()

    expect(sentOccasions().map((sent) => sent.length)).toEqual([100, 100, 50])
    expect(await readOutbox('m1')).toEqual([])
  })

  test('awards enqueued during a send go out in the next one', async () => {
    const first = Promise.withResolvers()
    sendMock.mockReturnValueOnce(first.promise)
    start()
    await settle()

    queue.enqueue(award(0))
    queue.enqueue(award(1))
    first.resolve({})
    await settle()

    expect(sentOccasions()).toEqual([['e0'], ['e1']])
  })

  test('an award enqueued while the stored queue loads ships with it in one send', async () => {
    await persist('m1', [award(0)])
    start()

    queue.enqueue(award(1))
    await settle()

    expect(sentOccasions()).toEqual([['e0', 'e1']])
  })

  test('shares one send between concurrent flushes', async () => {
    sendMock.mockReturnValue(Promise.withResolvers().promise)
    await persist('m1', awards(1))
    start()

    shared.events.signedIn.emit()
    await settle()

    expect(sendMock).toHaveBeenCalledOnce()
  })

  test('sends nothing for an empty queue', async () => {
    start()
    await settle()

    expect(sendMock).not.toHaveBeenCalled()
  })

  test('a retry resends the queue head, newer awards included', async () => {
    failOnce()
    start()
    queue.enqueue(award(0))
    await settle()

    await persist('m1', awards(1, 1))
    otherTabWrote('m1')
    await vi.advanceTimersByTimeAsync(2_000)
    await settle()

    expect(sentOccasions()).toEqual([['e0'], ['e0', 'e1']])
  })

  test('retries after 2, 4, then 8 seconds while sends keep failing', async () => {
    sendMock.mockRejectedValue(new Error('offline'))
    start()
    queue.enqueue(award(0))
    await settle()
    expect(sendMock).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1_999)
    expect(sendMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(sendMock).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(3_999)
    expect(sendMock).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(sendMock).toHaveBeenCalledTimes(3)

    await vi.advanceTimersByTimeAsync(8_000)
    expect(sendMock).toHaveBeenCalledTimes(4)
  })

  test('a successful send resets the backoff to 2 seconds', async () => {
    failOnce()
    failOnce()
    start()
    queue.enqueue(award(0))
    await settle()
    await vi.advanceTimersByTimeAsync(2_000)
    await vi.advanceTimersByTimeAsync(4_000)
    expect(sendMock).toHaveBeenCalledTimes(3)

    sendMock.mockRejectedValue(new Error('offline again'))
    queue.enqueue(award(5))
    await settle()
    await vi.advanceTimersByTimeAsync(2_000)

    expect(sendMock).toHaveBeenCalledTimes(5)
  })

  test.each(['online', 'focus'])('retries a failed send at once on %s', async (trigger) => {
    failOnce()
    start()
    queue.enqueue(award(0))
    await settle()

    window.dispatchEvent(new Event(trigger))
    await settle()

    expect(sendMock).toHaveBeenCalledTimes(2)
  })

  test('online and focus do nothing when no send has failed', async () => {
    sendMock.mockReturnValue(Promise.withResolvers().promise)
    start()
    await settle()

    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('focus'))
    await settle()

    expect(sendMock).not.toHaveBeenCalled()
  })

  test('an enqueue after a failure sends at once, carrying the failed head', async () => {
    failOnce()
    start()
    queue.enqueue(award(0))
    await settle()

    queue.enqueue(award(1))
    expect(sendMock).toHaveBeenCalledTimes(2)

    await settle()
    await vi.advanceTimersByTimeAsync(60_000)

    expect(sentOccasions()).toEqual([['e0'], ['e0', 'e1']])
  })

  test('stops listening for online and focus once its scope is disposed', async () => {
    sendMock.mockRejectedValue(new Error('offline'))
    start()
    queue.enqueue(award(0))
    await settle()
    scope.stop()

    window.dispatchEvent(new Event('online'))
    await settle()

    expect(sendMock).toHaveBeenCalledTimes(1)
  })

  test('is in flight while a request is loading', async () => {
    const pending = Promise.withResolvers()
    sendMock.mockReturnValueOnce(pending.promise)
    start()

    queue.enqueue(award(0))
    await settle()
    expect(queue.in_flight()).toBe(true)

    pending.resolve({})
    await settle()

    expect(queue.in_flight()).toBe(false)
  })

  describe('in_flight after a failure', () => {
    test('is true while the stored queue loads, false once it has', async () => {
      start()
      expect(queue.in_flight()).toBe(true)

      await settle()
      expect(queue.in_flight()).toBe(false)
    })

    test('is true while a failed send waits to retry', async () => {
      failOnce()
      start()

      queue.enqueue(award(0))
      await settle()

      expect(queue.in_flight()).toBe(true)
    })

    test('is false again once the retry succeeds', async () => {
      failOnce()
      start()
      queue.enqueue(award(0))
      await settle()

      await vi.advanceTimersByTimeAsync(2_000)
      await settle()

      expect(queue.in_flight()).toBe(false)
    })

    test('is false after a reset', async () => {
      failOnce()
      start()
      queue.enqueue(award(0))
      await settle()

      shared.session.user = undefined
      shared.events.reset.emit()

      expect(queue.in_flight()).toBe(false)
    })

    test('is false once another tab empties the queue', async () => {
      failOnce()
      start()
      queue.enqueue(award(0))
      await settle()

      await clearDeviceStorage()
      otherTabWrote('m1')
      await settle()

      expect(queue.in_flight()).toBe(false)
      expect(refetch).toHaveBeenCalledOnce()
    })
  })

  test('an award enqueued while another tab change is read stays queued', async () => {
    sendMock.mockReturnValue(Promise.withResolvers().promise)
    start()
    await settle()
    const read = Promise.withResolvers()
    vi.spyOn(webStorage, 'keys').mockReturnValueOnce(read.promise)

    await otherTabWrote('m1')
    queue.enqueue(award(0))
    read.resolve([])
    await settle()

    expect(queue.ops.value).toEqual([award(0)])
  })

  describe('drain on sign-out', () => {
    test('resolves at once when nothing is queued', async () => {
      start()
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await settle()

      expect(done).toHaveBeenCalledOnce()
      expect(sendMock).not.toHaveBeenCalled()
    })

    test('resolves once every queued award has been sent', async () => {
      await persist('m1', awards(150))
      shared.session.ensureResolved = () => new Promise(() => {})
      start()

      await shared.events.signingOut.emit()

      expect(await readOutbox('m1')).toEqual([])
      expect(sendMock).toHaveBeenCalledTimes(2)
    })

    test('resolves when a send fails, leaving the retry scheduled', async () => {
      await persist('m1', awards(1))
      sendMock.mockRejectedValue(new Error('offline'))
      shared.session.ensureResolved = () => new Promise(() => {})
      start()

      await shared.events.signingOut.emit()

      expect(sendMock).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(2_000)
      expect(sendMock).toHaveBeenCalledTimes(2)
    })
  })

  describe('reset', () => {
    test('drops the failure and its scheduled retry', async () => {
      failOnce()
      start()
      queue.enqueue(award(0))
      await settle()

      shared.session.user = undefined
      shared.events.reset.emit()
      await vi.advanceTimersByTimeAsync(60_000)
      window.dispatchEvent(new Event('online'))
      await settle()

      expect(sendMock).toHaveBeenCalledTimes(1)
    })

    test('releases a waiting drain', async () => {
      sendMock.mockReturnValue(Promise.withResolvers().promise)
      start()
      queue.enqueue(award(0))
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await settle()
      expect(done).not.toHaveBeenCalled()

      shared.events.reset.emit()
      await settle()

      expect(done).toHaveBeenCalledOnce()
    })

    test('a send that lands after a reset still drops its ops from the old member', async () => {
      const pending = Promise.withResolvers()
      sendMock.mockReturnValueOnce(pending.promise)
      start()
      queue.enqueue(award(0))
      await settle()

      shared.session.user = undefined
      shared.events.reset.emit()
      pending.resolve({ balance: 1 })
      await settle()

      expect(adopt).toHaveBeenCalledWith('m1', { balance: 1 })
      expect(await readOutbox('m1')).toEqual([])
      expect(sendMock).toHaveBeenCalledOnce()
    })

    test('a send that fails after a reset does not schedule a retry', async () => {
      const pending = Promise.withResolvers()
      sendMock.mockReturnValueOnce(pending.promise)
      start()
      queue.enqueue(award(0))
      await settle()

      shared.events.reset.emit()
      pending.reject(new Error('offline'))
      await vi.advanceTimersByTimeAsync(60_000)

      expect(sendMock).toHaveBeenCalledOnce()
    })

    test('lets a fresh send start after a reset mid-send', async () => {
      sendMock.mockReturnValueOnce(Promise.withResolvers().promise)
      await persist('m2', [award(7)])
      start()
      queue.enqueue(award(0))
      await settle()

      shared.session.user = { id: 'm2' }
      shared.events.reset.emit()
      shared.events.signedIn.emit()
      await settle()

      expect(sentOccasions()).toEqual([['e0'], ['e7']])
    })
  })
})
