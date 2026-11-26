import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada } from '@pinia/colada'
import { flushPromises } from '@vue/test-utils'
import { E1, E2, E3, ev, passedRow, rated } from '../../shared/rewards/fixtures.js'

const { shared, fetchRewardStateMock, fetchRewardBucketMock, confirmRewardEventsMock } = vi.hoisted(
  () => ({
    shared: {},
    fetchRewardStateMock: vi.fn(),
    fetchRewardBucketMock: vi.fn(),
    confirmRewardEventsMock: vi.fn()
  })
)

vi.mock('@/api/rewards/db', () => ({
  fetchRewardState: fetchRewardStateMock,
  fetchRewardBucket: fetchRewardBucketMock,
  confirmRewardEvents: confirmRewardEventsMock,
  fetchSessionEarnings: vi.fn()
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

import { useRewardStore } from '@/stores/rewards'

const S1 = 'session:s1'
const NO_ROWS = { events: [], payouts: [] }

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function recorded(...rows) {
  return {
    state: { balance: 5, remainder: 0 },
    events: Object.fromEntries(rows.map(([id, outcome, payouts]) => [id, { outcome, payouts }]))
  }
}

function paidFor({ id, payload }) {
  return passedRow(id, payload.card_id, payload.session_id)
}

function confirmEverything(overrides = {}) {
  confirmRewardEventsMock.mockImplementation(async (events) => ({
    state: { balance: 5, remainder: 400 },
    events: Object.fromEntries(
      events.map((event) => [
        event.id,
        overrides[event.id] ?? { outcome: 'recorded', payouts: [paidFor(event)] }
      ])
    )
  }))
}

describe('useRewardStore', () => {
  let app
  let store
  let earned

  function start() {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    store = useRewardStore()
    earned = vi.fn()
    store.earned.on(earned)
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    shared.session.user = { id: 'm1' }
    fetchRewardStateMock.mockReset().mockResolvedValue({ balance: 4, remainder: 900 })
    fetchRewardBucketMock.mockReset().mockResolvedValue(NO_ROWS)
    confirmRewardEventsMock.mockReset()
    confirmEverything()
    start()
  })

  afterEach(() => {
    store.$dispose()
    app.unmount()
    vi.useRealTimers()
  })

  async function settle() {
    await flushPromises()
    await flushPromises()
  }

  describe('report and predict', () => {
    test('shows the predicted reward at once, carrying across a paperclip, before the server answers', async () => {
      await settle()
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))

      await store.report(ev(rated(E1, 'c1')))

      expect(store.shown).toEqual({ balance: 5, remainder: 100 })
    })

    test('signals the earned reward once with its rule, occasion, amount and event', async () => {
      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(earned).toHaveBeenCalledOnce()
      expect(earned).toHaveBeenCalledWith({
        event_id: E1,
        rule_key: 'study.card_passed',
        occasion: 'session:s1:card:c1',
        amount: 200
      })
    })

    test('sends the reported event to the server', async () => {
      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(confirmRewardEventsMock.mock.calls[0][0].map(({ id }) => id)).toEqual([E1])
    })

    test('lowercases the event id it keeps and sends', async () => {
      await store.report(ev(rated(E1, 'c1')))
      const upper = { ...ev(rated(E2, 'c2')), id: E2.toUpperCase() }

      await store.report(upper)
      await settle()

      const sent = confirmRewardEventsMock.mock.calls.flatMap(([events]) => events)
      expect(sent.map(({ id }) => id)).toEqual([E1, E2])
    })

    test('ignores a re-report of an event already reported', async () => {
      await store.report(ev(rated(E1, 'c1')))
      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(earned).toHaveBeenCalledOnce()
      expect(confirmRewardEventsMock.mock.calls.flatMap(([events]) => events)).toHaveLength(1)
    })

    test('does nothing when signed out', async () => {
      shared.session.user = undefined

      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(confirmRewardEventsMock).not.toHaveBeenCalled()
      expect(fetchRewardBucketMock).not.toHaveBeenCalled()
    })

    test('handles events reported together one after another, in order', async () => {
      await Promise.all([store.report(ev(rated(E1, 'c1'))), store.report(ev(rated(E2, 'c2')))])
      await settle()

      expect(earned.mock.calls.map(([payout]) => payout.event_id)).toEqual([E1, E2])
    })
  })

  describe('confirm outcomes', () => {
    test('a different server amount moves the shown balance to the server state with no signal', async () => {
      await settle()
      confirmEverything({
        [E1]: { outcome: 'recorded', payouts: [{ ...passedRow(E1, 'c1'), amount: 50 }] }
      })

      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 400 })
      expect(earned).toHaveBeenCalledOnce()
    })

    test('a skipped event leaves the shown balance with no further signal', async () => {
      await settle()
      confirmRewardEventsMock.mockResolvedValue(recorded([E1, 'skipped', []]))

      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 0 })
      expect(earned).toHaveBeenCalledOnce()
    })

    test('a malformed reply keeps the event pending and retries once after the backoff', async () => {
      await settle()
      confirmRewardEventsMock.mockReset().mockImplementation(async () => {
        throw new Error('malformed_response')
      })

      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(confirmRewardEventsMock).toHaveBeenCalledTimes(1)
      expect(store.read(S1).payouts).toEqual([{ ...passedRow(E1, 'c1'), confirmed: false }])
      expect(store.shown).toEqual({ balance: 5, remainder: 100 })

      await vi.advanceTimersByTimeAsync(1_999)
      await settle()
      expect(confirmRewardEventsMock).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(1)
      await settle()
      expect(confirmRewardEventsMock).toHaveBeenCalledTimes(2)
      expect(confirmRewardEventsMock.mock.calls[1][0].map(({ id }) => id)).toEqual([E1])
      expect(store.read(S1).payouts).toEqual([{ ...passedRow(E1, 'c1'), confirmed: false }])
    })

    test('a confirmed event shows as confirmed in its bucket', async () => {
      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(store.read(S1)).toEqual({
        events: [expect.objectContaining({ id: E1 })],
        payouts: [{ ...passedRow(E1, 'c1'), confirmed: true }]
      })
    })

    test('a confirmation does not remove the predicted reward of an event not yet confirmed', async () => {
      await settle()
      const first = deferred()
      confirmRewardEventsMock.mockReturnValueOnce(first.promise)
      await store.report(ev(rated(E1, 'c1')))
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))
      await store.report(ev(rated(E2, 'c2')))

      first.resolve(recorded([E1, 'recorded', [passedRow(E1, 'c1')]]))
      await settle()

      expect(store.read(S1).payouts).toEqual([
        { ...passedRow(E1, 'c1'), confirmed: true },
        { ...passedRow(E2, 'c2'), confirmed: false }
      ])
    })
  })

  describe('buckets', () => {
    test('preload loads a bucket ahead of its first event, once', async () => {
      await store.preload(S1)
      await store.preload(S1)
      await store.report(ev(rated(E1, 'c1')))

      expect(fetchRewardBucketMock).toHaveBeenCalledOnce()
      expect(fetchRewardBucketMock).toHaveBeenCalledWith(S1)
    })

    test('adopting a bucket that holds a still-predicted event signals nothing more', async () => {
      await settle()
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))
      await store.report(ev(rated(E1, 'c1')))
      expect(earned).toHaveBeenCalledOnce()
      fetchRewardBucketMock.mockResolvedValue({
        events: [rated(E1, 'c1')],
        payouts: [passedRow(E1, 'c1')]
      })

      await store.preload('session:other')

      expect(earned).toHaveBeenCalledOnce()
      expect(store.read(S1)).toEqual({
        events: [expect.objectContaining({ id: E1 })],
        payouts: [{ ...passedRow(E1, 'c1'), confirmed: true }]
      })
      expect(store.shown).toEqual({ balance: 4, remainder: 900 })
    })

    test('preload does nothing when signed out', async () => {
      shared.session.user = undefined

      await store.preload(S1)

      expect(fetchRewardBucketMock).not.toHaveBeenCalled()
    })

    test('read is undefined for a bucket that was never loaded', () => {
      expect(store.read(S1)).toBeUndefined()
    })

    test('read returns the loaded bucket whole, confirmed rows from the server', async () => {
      fetchRewardBucketMock.mockResolvedValue({
        events: [rated(E3, 'c3')],
        payouts: [passedRow(E3, 'c3')]
      })

      await store.preload(S1)

      expect(store.read(S1)).toEqual({
        events: [expect.objectContaining({ id: E3 })],
        payouts: [{ ...passedRow(E3, 'c3'), confirmed: true }]
      })
    })

    test('when the bucket cannot load, the event is still sent but nothing is signalled', async () => {
      await settle()
      fetchRewardBucketMock.mockRejectedValue(new Error('offline'))

      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
      expect(store.shown).toEqual({ balance: 5, remainder: 400 })
    })

    test('retries loading a bucket on the next report after it failed', async () => {
      fetchRewardBucketMock.mockRejectedValueOnce(new Error('offline'))

      await store.report(ev(rated(E1, 'c1')))
      await store.report(ev(rated(E2, 'c2')))

      expect(fetchRewardBucketMock).toHaveBeenCalledTimes(2)
      expect(earned).toHaveBeenCalledOnce()
    })
  })

  describe('the confirmed state', () => {
    test('is shown once fetched when the app opens', async () => {
      await settle()

      expect(fetchRewardStateMock).toHaveBeenCalledOnce()
      expect(store.shown).toEqual({ balance: 4, remainder: 900 })
    })

    test('a confirmed-state refresh after the first confirm reaches the shown balance', async () => {
      await settle()
      await store.report(ev(rated(E1, 'c1')))
      await settle()
      expect(store.shown).toEqual({ balance: 5, remainder: 400 })

      fetchRewardStateMock.mockResolvedValue({ balance: 9, remainder: 10 })
      await vi.advanceTimersByTimeAsync(10_000)
      window.dispatchEvent(new Event('online'))
      await settle()

      expect(store.shown).toEqual({ balance: 9, remainder: 10 })
    })

    test('a refetch in flight when a send starts is dropped', async () => {
      const stale = deferred()
      fetchRewardStateMock.mockReset().mockReturnValue(stale.promise)
      store.$dispose()
      app.unmount()
      start()
      await settle()
      const send = deferred()
      confirmRewardEventsMock.mockReturnValue(send.promise)

      await store.report(ev(rated(E1, 'c1')))
      stale.resolve({ balance: 99, remainder: 0 })
      await settle()

      expect(store.shown).toBeUndefined()

      send.resolve({
        state: { balance: 5, remainder: 400 },
        events: { [E1]: { outcome: 'recorded', payouts: [passedRow(E1, 'c1')] } }
      })
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 400 })
    })

    test('does not refetch on reconnect while a send is in flight', async () => {
      await settle()
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))
      await store.report(ev(rated(E1, 'c1')))
      await vi.advanceTimersByTimeAsync(10_000)
      fetchRewardStateMock.mockClear()

      window.dispatchEvent(new Event('online'))
      await settle()

      expect(fetchRewardStateMock).not.toHaveBeenCalled()
    })

    test.each([
      ['the tab becoming visible', () => document.dispatchEvent(new Event('visibilitychange'))],
      ['reconnecting', () => window.dispatchEvent(new Event('online'))]
    ])(
      'does not refetch on %s while a retry batch is held, and the balance holds',
      async (_label, trigger) => {
        await settle()
        confirmRewardEventsMock.mockRejectedValue(new Error('offline'))
        await store.report(ev(rated(E1, 'c1')))
        await settle()
        await vi.advanceTimersByTimeAsync(13_000)
        fetchRewardStateMock.mockClear()
        fetchRewardStateMock.mockResolvedValue({ balance: 99, remainder: 0 })

        trigger()
        await settle()

        expect(fetchRewardStateMock).not.toHaveBeenCalled()
        expect(store.shown).toEqual({ balance: 5, remainder: 100 })
      }
    )

    test('refreshing resumes once the held retry succeeds', async () => {
      await settle()
      confirmRewardEventsMock.mockRejectedValueOnce(new Error('offline'))
      await store.report(ev(rated(E1, 'c1')))
      await settle()
      await vi.advanceTimersByTimeAsync(2_000)
      await settle()
      await vi.advanceTimersByTimeAsync(10_000)
      fetchRewardStateMock.mockClear()

      window.dispatchEvent(new Event('online'))
      await settle()

      expect(fetchRewardStateMock).toHaveBeenCalled()
    })

    test('refreshing resumes once a reset drops the held retry', async () => {
      await settle()
      confirmRewardEventsMock.mockRejectedValue(new Error('offline'))
      await store.report(ev(rated(E1, 'c1')))
      await settle()

      shared.events.reset.emit()
      await vi.advanceTimersByTimeAsync(10_000)
      fetchRewardStateMock.mockClear()
      window.dispatchEvent(new Event('online'))
      await settle()

      expect(fetchRewardStateMock).toHaveBeenCalled()
    })

    test('refetches after a send fails', async () => {
      await settle()
      await vi.advanceTimersByTimeAsync(10_000)
      fetchRewardStateMock.mockClear()
      confirmRewardEventsMock.mockRejectedValue(new Error('offline'))

      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(fetchRewardStateMock).toHaveBeenCalled()
    })

    test('keeps the predicted reward shown while a failed send waits to retry', async () => {
      await settle()
      confirmRewardEventsMock.mockRejectedValue(new Error('offline'))

      await store.report(ev(rated(E1, 'c1')))
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 100 })
    })

    test('does not count a reward twice once the new state arrives while it is still predicted', async () => {
      await settle()
      const send = deferred()
      confirmRewardEventsMock.mockReturnValue(send.promise)
      await store.report(ev(rated(E1, 'c1')))

      send.resolve({
        state: { balance: 5, remainder: 100 },
        events: { [E1]: { outcome: 'recorded', payouts: [passedRow(E1, 'c1')] } }
      })
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 100 })
    })
  })

  describe('retries', () => {
    test('a retry after the member signed out sends nothing', async () => {
      confirmRewardEventsMock.mockRejectedValue(new Error('offline'))
      await store.report(ev(rated(E1, 'c1')))
      await settle()

      shared.session.user = undefined
      await vi.advanceTimersByTimeAsync(2_000)
      await settle()

      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
    })

    test('resends a failed batch after 2 seconds', async () => {
      confirmRewardEventsMock.mockRejectedValueOnce(new Error('offline'))
      confirmEverything()

      await store.report(ev(rated(E1, 'c1')))
      await settle()
      expect(confirmRewardEventsMock).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(2_000)
      await settle()

      expect(confirmRewardEventsMock).toHaveBeenCalledTimes(2)
      expect(confirmRewardEventsMock.mock.calls[1][0].map(({ id }) => id)).toEqual([E1])
    })
  })

  describe('sign-out', () => {
    test('signing out sends unsent events before it resolves', async () => {
      await settle()
      const send = deferred()
      confirmRewardEventsMock.mockReturnValueOnce(send.promise)
      await store.report(ev(rated(E1, 'c1')))
      confirmRewardEventsMock.mockReset()
      confirmEverything()
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await settle()
      expect(done).not.toHaveBeenCalled()

      send.resolve(recorded([E1, 'recorded', [passedRow(E1, 'c1')]]))
      await settle()

      expect(done).toHaveBeenCalledOnce()
    })

    test('signing out predicts, signals and sends a report whose bucket loads within a second', async () => {
      await settle()
      const bucket = deferred()
      fetchRewardBucketMock.mockReturnValueOnce(bucket.promise)
      store.report(ev(rated(E1, 'c1')))
      await flushPromises()
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await vi.advanceTimersByTimeAsync(999)
      expect(done).not.toHaveBeenCalled()

      bucket.resolve(NO_ROWS)
      await settle()

      expect(earned).toHaveBeenCalledOnce()
      expect(earned).toHaveBeenCalledWith(expect.objectContaining({ event_id: E1, amount: 200 }))
      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
      expect(confirmRewardEventsMock.mock.calls[0][0].map(({ id }) => id)).toEqual([E1])
      expect(done).toHaveBeenCalledOnce()
    })

    test('signing out sends a report unpredicted when its bucket load hangs, and a late load does not re-add it', async () => {
      await settle()
      const bucket = deferred()
      fetchRewardBucketMock.mockReturnValueOnce(bucket.promise)
      store.report(ev(rated(E1, 'c1')))
      await flushPromises()
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await vi.advanceTimersByTimeAsync(1_000)
      await settle()

      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
      expect(confirmRewardEventsMock.mock.calls[0][0].map(({ id }) => id)).toEqual([E1])
      expect(earned).not.toHaveBeenCalled()
      expect(done).toHaveBeenCalledOnce()

      bucket.resolve(NO_ROWS)
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
    })

    test('signing out skips a waiting report whose event is already held', async () => {
      await settle()
      const bucket = deferred()
      fetchRewardBucketMock.mockReturnValueOnce(bucket.promise)
      store.report(ev(rated(E1, 'c1')))
      store.report(ev(rated(E1, 'c1')))
      await flushPromises()

      shared.events.signingOut.emit()
      await vi.advanceTimersByTimeAsync(1_000)
      await settle()

      expect(
        confirmRewardEventsMock.mock.calls.flatMap(([events]) => events.map(({ id }) => id))
      ).toEqual([E1])
      expect(earned).not.toHaveBeenCalled()
    })

    test('signing out with nothing unsent resolves without sending', async () => {
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await settle()

      expect(done).toHaveBeenCalledOnce()
      expect(confirmRewardEventsMock).not.toHaveBeenCalled()
    })

    test('a reset clears every bucket and event it held', async () => {
      await store.report(ev(rated(E1, 'c1')))
      await settle()
      expect(store.read(S1).events).toHaveLength(1)

      shared.events.reset.emit()

      expect(store.read(S1)).toBeUndefined()
    })

    test('after a reset the next member loads buckets afresh', async () => {
      await store.preload(S1)

      shared.events.reset.emit()
      await store.preload(S1)

      expect(fetchRewardBucketMock).toHaveBeenCalledTimes(2)
    })

    test('a reset while a bucket is loading drops the event with no signal and no send', async () => {
      const bucket = deferred()
      fetchRewardBucketMock.mockReturnValue(bucket.promise)

      const reporting = store.report(ev(rated(E1, 'c1')))
      await flushPromises()
      shared.events.reset.emit()
      bucket.resolve(NO_ROWS)
      await reporting
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(confirmRewardEventsMock).not.toHaveBeenCalled()
      expect(store.read(S1)).toBeUndefined()
    })

    test('a report queued behind a bucket load never reaches the next member after sign-out and sign-in', async () => {
      await settle()
      const stale = deferred()
      fetchRewardBucketMock.mockReturnValueOnce(stale.promise)
      const queued = store.report(ev(rated(E1, 'c1')))
      await flushPromises()

      shared.events.reset.emit()
      shared.session.user = { id: 'm2' }
      stale.resolve(NO_ROWS)
      await queued
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(confirmRewardEventsMock).not.toHaveBeenCalled()
      expect(store.read(S1)).toBeUndefined()
    })

    test('a report after a reset does not wait on the old queue', async () => {
      await settle()
      const stale = deferred()
      fetchRewardBucketMock.mockReturnValueOnce(stale.promise)
      store.report(ev(rated(E1, 'c1')))
      await flushPromises()

      shared.events.reset.emit()
      shared.session.user = { id: 'm2' }
      await store.report(ev(rated(E2, 'c2')))
      await settle()

      expect(earned.mock.calls.map(([payout]) => payout.event_id)).toEqual([E2])

      stale.resolve(NO_ROWS)
      await settle()

      expect(earned).toHaveBeenCalledOnce()
      expect(store.read(S1).events.map(({ id }) => id)).toEqual([E2])
      expect(confirmRewardEventsMock.mock.calls.flatMap(([events]) => events)).toHaveLength(1)
    })

    test('a reset while a send is in flight leaves nothing held when it settles', async () => {
      await settle()
      const send = deferred()
      confirmRewardEventsMock.mockReturnValue(send.promise)
      await store.report(ev(rated(E1, 'c1')))

      shared.events.reset.emit()
      send.resolve(recorded([E1, 'recorded', [passedRow(E1, 'c1')]]))
      await settle()

      expect(store.read(S1)).toBeUndefined()
      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
    })

    test('a reset forgets the failed batch so no retry fires', async () => {
      confirmRewardEventsMock.mockRejectedValue(new Error('offline'))
      await store.report(ev(rated(E1, 'c1')))
      await settle()

      shared.events.reset.emit()
      await vi.advanceTimersByTimeAsync(60_000)
      await settle()

      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
    })
  })
})
