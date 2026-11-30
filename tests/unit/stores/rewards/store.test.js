import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada } from '@pinia/colada'
import { flushPromises } from '@vue/test-utils'
import { defineReward, passClip } from '@shared/rewards'

const multiClip = defineReward({ key: 'test.multi_clip', amount: 1, cap: 100 })

const { shared, fetchPaperclipBalanceMock, awardPaperclipsMock, warnMock } = vi.hoisted(() => ({
  shared: {},
  fetchPaperclipBalanceMock: vi.fn(),
  awardPaperclipsMock: vi.fn(),
  warnMock: vi.fn()
}))

vi.mock('@/api/rewards/db', () => ({
  fetchPaperclipBalance: fetchPaperclipBalanceMock,
  awardPaperclips: awardPaperclipsMock
}))

vi.mock('@/utils/logger', () => ({ default: { warn: warnMock, error: vi.fn() } }))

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
import { useRewardStore } from '@/stores/rewards'

const PASS = 'session:s1:passes:5'

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useRewardStore', () => {
  let app
  let store
  let paperclips
  let earned

  function start() {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    store = useRewardStore()
    paperclips = usePaperclipStore()
    earned = vi.fn()
    store.earned.on(earned)
  }

  async function settle() {
    await flushPromises()
    await flushPromises()
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    shared.session.user = { id: 'm1' }
    warnMock.mockClear()
    fetchPaperclipBalanceMock.mockReset().mockResolvedValue(4)
    awardPaperclipsMock.mockReset().mockResolvedValue(5)
    start()
  })

  afterEach(() => {
    store.$dispose()
    paperclips.$dispose()
    app.unmount()
    vi.useRealTimers()
  })

  describe('balance', () => {
    test('adds awards not yet synced to the shown balance', async () => {
      await settle()
      awardPaperclipsMock.mockReturnValue(deferred().promise)

      store.award(passClip, PASS)

      expect(paperclips.balance).toBe(5)
    })

    test('adopts the server balance once the award syncs', async () => {
      await settle()
      awardPaperclipsMock.mockResolvedValue(9)

      store.award(passClip, PASS)
      await settle()

      expect(paperclips.balance).toBe(9)
    })

    test('holds the balance refresh while an award is sending', async () => {
      await settle()
      const send = deferred()
      awardPaperclipsMock.mockReturnValueOnce(send.promise)
      store.award(passClip, PASS)

      shared.session.user = { id: 'm2' }
      await settle()
      expect(fetchPaperclipBalanceMock).toHaveBeenCalledOnce()

      send.resolve(5)
      await settle()

      expect(fetchPaperclipBalanceMock).toHaveBeenCalledTimes(2)
    })

    test('holds the balance refresh while a failed send waits to retry', async () => {
      await settle()
      awardPaperclipsMock.mockRejectedValueOnce(new Error('offline'))
      store.award(passClip, PASS)
      await settle()

      shared.session.user = { id: 'm2' }
      await settle()

      expect(fetchPaperclipBalanceMock).toHaveBeenCalledOnce()
    })

    test('stops adding to the balance once disposed', async () => {
      await settle()
      awardPaperclipsMock.mockReturnValue(deferred().promise)
      store.award(passClip, PASS)

      store.$dispose()

      expect(paperclips.balance).toBe(4)
    })
  })

  describe('settled', () => {
    test('is true with nothing awaiting sync', async () => {
      await settle()

      expect(store.settled).toBe(true)
    })

    test('is false while a recovered award is unsynced', async () => {
      await settle()
      awardPaperclipsMock.mockReturnValue(deferred().promise)

      store.award(passClip, PASS, 1, { recover: true })

      expect(store.settled).toBe(false)
    })

    test('turns true once the recovered award syncs', async () => {
      await settle()
      const send = deferred()
      awardPaperclipsMock.mockReturnValueOnce(send.promise)
      store.award(passClip, PASS, 1, { recover: true })

      send.resolve(5)
      await settle()

      expect(store.settled).toBe(true)
    })

    test('stays true while a normal award is unsynced', async () => {
      await settle()
      awardPaperclipsMock.mockReturnValue(deferred().promise)

      store.award(passClip, PASS)

      expect(store.settled).toBe(true)
    })
  })

  describe('award', () => {
    test('returns the awarded amount, signals it, and sends it', async () => {
      await settle()

      const amount = store.award(passClip, PASS)
      await settle()

      expect(amount).toBe(1)
      expect(earned).toHaveBeenCalledExactlyOnceWith({
        key: 'study.pass_clip',
        occasion: PASS,
        amount: 1
      })
      expect(awardPaperclipsMock).toHaveBeenCalledExactlyOnceWith([
        { key: 'study.pass_clip', occasion: PASS, amount: 1 }
      ])
    })

    test('defaults the amount to the reward amount', async () => {
      await settle()

      expect(store.award(passClip, PASS)).toBe(passClip.amount)
    })

    test('does nothing when signed out', async () => {
      shared.session.user = undefined

      expect(store.award(passClip, PASS)).toBe(0)
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(awardPaperclipsMock).not.toHaveBeenCalled()
    })

    test('clamps an amount above the cap and warns', async () => {
      await settle()

      const amount = store.award(multiClip, 'session:s1', 250)
      await settle()

      expect(amount).toBe(100)
      expect(awardPaperclipsMock).toHaveBeenCalledWith([
        { key: 'test.multi_clip', occasion: 'session:s1', amount: 100 }
      ])
      expect(warnMock).toHaveBeenCalledOnce()
    })

    test('does not warn for an amount within the cap', async () => {
      await settle()

      store.award(multiClip, 'session:s1', 3)

      expect(warnMock).not.toHaveBeenCalled()
    })

    test('floors a fractional amount to whole clips', async () => {
      await settle()

      expect(store.award(multiClip, 'session:s1', 2.9)).toBe(2)
    })

    test.each([0, -3, 0.4])('ignores an amount of %s', async (amount) => {
      await settle()

      expect(store.award(multiClip, 'session:s1', amount)).toBe(0)
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(awardPaperclipsMock).not.toHaveBeenCalled()
    })

    test('ignores a repeat of the same reward and occasion, even after it synced', async () => {
      await settle()

      store.award(passClip, PASS)
      await settle()
      const again = store.award(passClip, PASS)
      await settle()

      expect(again).toBe(0)
      expect(earned).toHaveBeenCalledOnce()
      expect(awardPaperclipsMock).toHaveBeenCalledOnce()
    })

    test('accepts the same reward on a different occasion', async () => {
      await settle()

      store.award(passClip, 'session:s1:passes:5')
      store.award(passClip, 'session:s1:passes:10')

      expect(earned).toHaveBeenCalledTimes(2)
    })

    test('sends an award made during a send in the next one', async () => {
      await settle()
      const first = deferred()
      awardPaperclipsMock.mockReturnValueOnce(first.promise)

      store.award(passClip, 'session:s1:passes:5')
      store.award(passClip, 'session:s1:passes:10')
      first.resolve(5)
      await settle()

      expect(awardPaperclipsMock.mock.calls.map(([batch]) => batch.map((a) => a.occasion))).toEqual(
        [['session:s1:passes:5'], ['session:s1:passes:10']]
      )
    })
  })

  describe('recover', () => {
    test('sends the award without signalling it', async () => {
      await settle()

      const amount = store.award(passClip, PASS, 1, { recover: true })
      await settle()

      expect(amount).toBe(1)
      expect(earned).not.toHaveBeenCalled()
      expect(awardPaperclipsMock).toHaveBeenCalledOnce()
    })

    test('is left out of the shown balance while unsynced', async () => {
      await settle()
      awardPaperclipsMock.mockReturnValue(deferred().promise)

      store.award(passClip, PASS, 1, { recover: true })

      expect(paperclips.balance).toBe(4)
    })

    test('still dedupes against a later normal award', async () => {
      await settle()

      store.award(passClip, PASS, 1, { recover: true })

      expect(store.award(passClip, PASS)).toBe(0)
      expect(earned).not.toHaveBeenCalled()
    })
  })

  describe('retries', () => {
    test('shows an unsynced award while a failed send waits to retry', async () => {
      await settle()
      awardPaperclipsMock.mockRejectedValueOnce(new Error('offline'))

      store.award(passClip, PASS)
      await settle()

      expect(paperclips.balance).toBe(5)
    })

    test('resends the failed award after 2 seconds', async () => {
      await settle()
      awardPaperclipsMock.mockRejectedValueOnce(new Error('offline'))
      store.award(passClip, PASS)
      await settle()

      await vi.advanceTimersByTimeAsync(2_000)
      await settle()

      expect(awardPaperclipsMock).toHaveBeenCalledTimes(2)
      expect(paperclips.balance).toBe(5)
    })
  })

  describe('sign-out', () => {
    test('sends unsent awards before it resolves', async () => {
      await settle()
      const send = deferred()
      awardPaperclipsMock.mockReturnValueOnce(send.promise)
      store.award(passClip, PASS)
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await settle()
      expect(done).not.toHaveBeenCalled()

      send.resolve(5)
      await settle()

      expect(done).toHaveBeenCalledOnce()
    })

    test('resolves without sending when nothing is unsent', async () => {
      await settle()

      await shared.events.signingOut.emit()

      expect(awardPaperclipsMock).not.toHaveBeenCalled()
    })
  })

  describe('reset', () => {
    test('drops unsynced awards from the shown balance', async () => {
      await settle()
      awardPaperclipsMock.mockReturnValue(deferred().promise)
      store.award(passClip, PASS)

      shared.events.reset.emit()

      expect(paperclips.balance).toBe(4)
    })

    test('forgets what was awarded so the next member can earn the same occasion', async () => {
      await settle()
      store.award(passClip, PASS)
      await settle()

      shared.events.reset.emit()

      expect(store.award(passClip, PASS)).toBe(1)
    })

    test('a send in flight when it resets leaves nothing to retry', async () => {
      await settle()
      const send = deferred()
      awardPaperclipsMock.mockReturnValueOnce(send.promise)
      store.award(passClip, PASS)

      shared.events.reset.emit()
      send.reject(new Error('offline'))
      await settle()
      await vi.advanceTimersByTimeAsync(60_000)
      await settle()

      expect(awardPaperclipsMock).toHaveBeenCalledOnce()
    })
  })
})
