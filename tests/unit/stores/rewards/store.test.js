import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada } from '@pinia/colada'
import { flushPromises } from '@vue/test-utils'
import { E1, E2, E3, landedRow, rated } from '../../shared/rewards/fixtures.js'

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

const S1_BUCKET = ['card.rated', { session_id: 's1' }]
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
  return landedRow(id, payload.card_id, payload.session_id, 4900)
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
    const ids = [E1, E2, E3]
    vi.spyOn(crypto, 'randomUUID').mockImplementation(() => ids.shift())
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
    vi.restoreAllMocks()
  })

  function reportCard(card, session = 's1') {
    return store.report('card.rated', rated(E1, card, session).payload)
  }

  function readS1() {
    return store.read(...S1_BUCKET)
  }

  async function settle() {
    await flushPromises()
    await flushPromises()
  }

  describe('report and predict', () => {
    test('shows the predicted reward at once, carrying across a paperclip, before the server answers', async () => {
      await settle()
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))

      await reportCard('c1')

      expect(store.shown).toEqual({ balance: 5, remainder: 100 })
    })

    test('signals the earned reward once with its event, rule, occasion, amount, before and clips', async () => {
      await reportCard('c1')
      await settle()

      expect(earned).toHaveBeenCalledOnce()
      expect(earned).toHaveBeenCalledWith({
        event: expect.objectContaining({ id: E1, type: 'card.rated' }),
        rule_key: 'study.card_passed',
        occasion: 'session:s1:card:c1',
        amount: 200,
        before: 4900,
        clips: 1
      })
    })

    test('a predicted report already signalled does not signal again when the server confirms it', async () => {
      await settle()
      confirmEverything({
        [E1]: { outcome: 'recorded', payouts: [landedRow(E1, 'c1', 's1', 4950)] }
      })

      await reportCard('c1')
      await settle()

      expect(earned).toHaveBeenCalledOnce()
      expect(earned.mock.calls[0][0].before).toBe(4900)
    })

    test('mints an id and an occurred_at for the reported payload', async () => {
      await reportCard('c1')
      await settle()

      const [sent] = confirmRewardEventsMock.mock.calls[0][0]

      expect(sent).toEqual({
        id: E1,
        type: 'card.rated',
        occurred_at: new Date().toISOString(),
        payload: rated(E1, 'c1').payload
      })
    })

    test('signals nothing when the reward stays within a paperclip', async () => {
      fetchRewardStateMock.mockResolvedValue({ balance: 4, remainder: 100 })
      store.$dispose()
      app.unmount()
      start()
      await settle()
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))

      await reportCard('c1')
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(readS1().totals).toEqual({ 'study.card_passed': { amount: 200, clips: 0 } })
    })

    test('sends every event reported together to the server', async () => {
      await Promise.all([reportCard('c1'), reportCard('c2')])
      await settle()

      expect(
        confirmRewardEventsMock.mock.calls.flatMap(([events]) => events.map(({ id }) => id))
      ).toEqual([E1, E2])
    })

    test('does nothing when signed out', async () => {
      shared.session.user = undefined

      await reportCard('c1')
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(confirmRewardEventsMock).not.toHaveBeenCalled()
      expect(fetchRewardBucketMock).not.toHaveBeenCalled()
    })

    test('handles events reported together one after another, in order', async () => {
      await Promise.all([reportCard('c1'), reportCard('c2')])
      await settle()

      expect(earned).toHaveBeenCalledOnce()
      expect(earned.mock.calls[0][0].event.id).toBe(E1)
      expect(readS1().payouts.map(({ event_id }) => event_id)).toEqual([E1, E2])
    })

    describe('before the confirmed state has loaded', () => {
      function startWithState(state) {
        fetchRewardStateMock.mockReset().mockReturnValue(state)
        store.$dispose()
        app.unmount()
        start()
      }

      test('a report waits for the state, then predicts against it and signals', async () => {
        const state = deferred()
        startWithState(state.promise)
        confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))
        await settle()

        void reportCard('c1')
        await settle()

        expect(earned).not.toHaveBeenCalled()
        expect(store.shown).toBeUndefined()

        state.resolve({ balance: 4, remainder: 900 })
        await settle()

        expect(earned).toHaveBeenCalledOnce()
        expect(earned.mock.calls[0][0].before).toBe(4900)
        expect(store.shown).toEqual({ balance: 5, remainder: 100 })
      })

      test('when the state cannot load, the event is sent unshown and signalled once when the server confirms it', async () => {
        const send = deferred()
        startWithState(Promise.reject(new Error('offline')))
        confirmRewardEventsMock.mockReturnValue(send.promise)
        await settle()

        await reportCard('c1')
        await settle()

        expect(earned).not.toHaveBeenCalled()
        expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
        expect(confirmRewardEventsMock.mock.calls[0][0].map(({ id }) => id)).toEqual([E1])

        send.resolve(recorded([E1, 'recorded', [landedRow(E1, 'c1', 's1', 4900)]]))
        await settle()

        expect(earned).toHaveBeenCalledOnce()
        expect(earned).toHaveBeenCalledWith(
          expect.objectContaining({
            event: expect.objectContaining({ id: E1 }),
            amount: 200,
            before: 4900,
            clips: 1
          })
        )
      })

      test('an unshown report whose confirmed payouts cross no paperclip never signals', async () => {
        startWithState(Promise.reject(new Error('offline')))
        confirmEverything({
          [E1]: { outcome: 'recorded', payouts: [landedRow(E1, 'c1', 's1', 4100)] }
        })
        await settle()

        await reportCard('c1')
        await settle()

        expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
        expect(earned).not.toHaveBeenCalled()
      })

      test('an unshown event the server skips signals nothing and is not kept', async () => {
        startWithState(Promise.reject(new Error('offline')))
        confirmEverything({ [E1]: { outcome: 'skipped', payouts: [] } })
        await settle()

        await reportCard('c1')
        await settle()

        expect(earned).not.toHaveBeenCalled()
        expect(readS1().events).toEqual([])
      })

      test('a failed send of an unshown event keeps it, and the retry confirm signals once', async () => {
        startWithState(Promise.reject(new Error('offline')))
        confirmRewardEventsMock.mockRejectedValueOnce(new Error('offline'))
        await settle()

        await reportCard('c1')
        await settle()
        expect(earned).not.toHaveBeenCalled()

        await vi.advanceTimersByTimeAsync(2_000)
        await settle()

        expect(confirmRewardEventsMock).toHaveBeenCalledTimes(2)
        expect(earned).toHaveBeenCalledOnce()
        expect(earned.mock.calls[0][0].event.id).toBe(E1)
      })

      test('a reset with unshown events pending clears them, so a later confirm signals nothing', async () => {
        const send = deferred()
        startWithState(Promise.reject(new Error('offline')))
        confirmRewardEventsMock.mockReturnValue(send.promise)
        await settle()

        await reportCard('c1')
        await settle()
        shared.events.reset.emit()
        send.resolve(recorded([E1, 'recorded', [landedRow(E1, 'c1', 's1', 4900)]]))
        await settle()

        expect(earned).not.toHaveBeenCalled()
        expect(readS1()).toBeUndefined()
      })

      test('several held reports are placed in order, each after the previous payouts', async () => {
        const state = deferred()
        startWithState(state.promise)
        confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))
        await settle()

        void reportCard('c1')
        void reportCard('c2')
        await settle()
        state.resolve({ balance: 4, remainder: 900 })
        await settle()

        expect(readS1().payouts.map(({ event_id, before }) => [event_id, before])).toEqual([
          [E1, 4900],
          [E2, 5100]
        ])
        expect(store.shown).toEqual({ balance: 5, remainder: 300 })
      })
    })
  })

  describe('confirm outcomes', () => {
    test('a different server amount moves the shown balance to the server state', async () => {
      await settle()
      confirmEverything({
        [E1]: { outcome: 'recorded', payouts: [{ ...landedRow(E1, 'c1', 's1', 4000), amount: 50 }] }
      })

      await reportCard('c1')
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 400 })
      expect(readS1().payouts).toEqual([
        { ...landedRow(E1, 'c1', 's1', 4000), amount: 50, confirmed: true }
      ])
      expect(readS1().totals).toEqual({ 'study.card_passed': { amount: 50, clips: 0 } })
    })

    test('the server confirming at another position replaces before and totals', async () => {
      await settle()
      confirmEverything({
        [E1]: {
          outcome: 'recorded',
          payouts: [landedRow(E1, 'c1', 's1', 4000)]
        }
      })

      await reportCard('c1')
      await settle()

      expect(readS1().payouts).toEqual([{ ...landedRow(E1, 'c1', 's1', 4000), confirmed: true }])
      expect(readS1().totals).toEqual({ 'study.card_passed': { amount: 200, clips: 0 } })
    })

    test('a skipped event leaves the shown balance with no further signal', async () => {
      await settle()
      confirmRewardEventsMock.mockResolvedValue(recorded([E1, 'skipped', []]))

      await reportCard('c1')
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 0 })
      expect(earned).toHaveBeenCalledOnce()
    })

    test('a malformed reply keeps the event pending and retries once after the backoff', async () => {
      await settle()
      confirmRewardEventsMock.mockReset().mockImplementation(async () => {
        throw new Error('malformed_response')
      })

      await reportCard('c1')
      await settle()

      expect(confirmRewardEventsMock).toHaveBeenCalledTimes(1)
      expect(readS1().payouts).toEqual([{ ...landedRow(E1, 'c1', 's1', 4900), confirmed: false }])
      expect(store.shown).toEqual({ balance: 5, remainder: 100 })

      await vi.advanceTimersByTimeAsync(1_999)
      await settle()
      expect(confirmRewardEventsMock).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(1)
      await settle()
      expect(confirmRewardEventsMock).toHaveBeenCalledTimes(2)
      expect(confirmRewardEventsMock.mock.calls[1][0].map(({ id }) => id)).toEqual([E1])
      expect(readS1().payouts).toEqual([{ ...landedRow(E1, 'c1', 's1', 4900), confirmed: false }])
    })

    test('a confirmed event shows as confirmed in its bucket', async () => {
      await reportCard('c1')
      await settle()

      expect(readS1()).toEqual({
        events: [expect.objectContaining({ id: E1 })],
        payouts: [{ ...landedRow(E1, 'c1', 's1', 4900), confirmed: true }],
        totals: { 'study.card_passed': { amount: 200, clips: 1 } }
      })
    })

    test('a confirmation does not remove the predicted reward of an event not yet confirmed', async () => {
      await settle()
      const first = deferred()
      confirmRewardEventsMock.mockReturnValueOnce(first.promise)
      await reportCard('c1')
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))
      await reportCard('c2')

      first.resolve(recorded([E1, 'recorded', [landedRow(E1, 'c1', 's1', 4900)]]))
      await settle()

      expect(readS1().payouts).toEqual([
        { ...landedRow(E1, 'c1', 's1', 4900), confirmed: true },
        { ...landedRow(E2, 'c2', 's1', 5100), confirmed: false }
      ])
    })
  })

  describe('a confirmation paying a key another unsent event predicted', () => {
    test('counts the key once, still sends the other event, and signals nothing more', async () => {
      await settle()
      const first = deferred()
      const second = deferred()
      fetchRewardBucketMock.mockRejectedValueOnce(new Error('offline'))
      confirmRewardEventsMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
      await reportCard('c1')
      await reportCard('c1')
      expect(earned).toHaveBeenCalledOnce()
      expect(store.shown).toEqual({ balance: 5, remainder: 100 })

      first.resolve(recorded([E1, 'recorded', [landedRow(E1, 'c1', 's1', 4900)]]))
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 0 })
      expect(readS1().payouts).toEqual([{ ...landedRow(E1, 'c1', 's1', 4900), confirmed: true }])
      expect(confirmRewardEventsMock).toHaveBeenCalledTimes(2)
      expect(confirmRewardEventsMock.mock.calls[1][0].map(({ id }) => id)).toEqual([E2])
      expect(earned).toHaveBeenCalledOnce()
    })
  })

  describe('buckets', () => {
    test('preload loads a bucket ahead of its first event, once', async () => {
      await store.preload(...S1_BUCKET)
      await store.preload(...S1_BUCKET)
      await reportCard('c1')

      expect(fetchRewardBucketMock).toHaveBeenCalledOnce()
      expect(fetchRewardBucketMock).toHaveBeenCalledWith('session:s1')
    })

    test('adopting a bucket that holds a still-predicted event signals nothing more', async () => {
      await settle()
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))
      await reportCard('c1')
      expect(earned).toHaveBeenCalledOnce()
      fetchRewardBucketMock.mockResolvedValue({
        events: [rated(E1, 'c1')],
        payouts: [landedRow(E1, 'c1', 's1', 4900)]
      })

      await store.preload('card.rated', { session_id: 'other' })

      expect(earned).toHaveBeenCalledOnce()
      expect(readS1()).toEqual({
        events: [expect.objectContaining({ id: E1 })],
        payouts: [{ ...landedRow(E1, 'c1', 's1', 4900), confirmed: true }],
        totals: { 'study.card_passed': { amount: 200, clips: 1 } }
      })
      expect(store.shown).toEqual({ balance: 4, remainder: 900 })
    })

    test('preload does nothing when signed out', async () => {
      shared.session.user = undefined

      await store.preload(...S1_BUCKET)

      expect(fetchRewardBucketMock).not.toHaveBeenCalled()
    })

    test('read is undefined for a bucket that was never loaded', () => {
      expect(readS1()).toBeUndefined()
    })

    test('read returns the loaded bucket whole, confirmed rows from the server', async () => {
      fetchRewardBucketMock.mockResolvedValue({
        events: [rated(E3, 'c3')],
        payouts: [landedRow(E3, 'c3', 's1', 0)]
      })

      await store.preload(...S1_BUCKET)

      expect(readS1()).toEqual({
        events: [expect.objectContaining({ id: E3 })],
        payouts: [{ ...landedRow(E3, 'c3', 's1', 0), confirmed: true }],
        totals: { 'study.card_passed': { amount: 200, clips: 0 } }
      })
    })

    test('when the bucket cannot load, the event is still sent but nothing is signalled', async () => {
      await settle()
      fetchRewardBucketMock.mockRejectedValue(new Error('offline'))

      await reportCard('c1')
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
      expect(store.shown).toEqual({ balance: 5, remainder: 400 })
    })

    test('retries loading a bucket on the next report after it failed', async () => {
      await settle()
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))
      fetchRewardBucketMock.mockRejectedValueOnce(new Error('offline'))

      await reportCard('c1')
      await reportCard('c2')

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
      await reportCard('c1')
      await settle()
      expect(store.shown).toEqual({ balance: 5, remainder: 400 })

      fetchRewardStateMock.mockResolvedValue({ balance: 9, remainder: 10 })
      await vi.advanceTimersByTimeAsync(10_000)
      window.dispatchEvent(new Event('online'))
      await settle()

      expect(store.shown).toEqual({ balance: 9, remainder: 10 })
    })

    test('a state refetch in flight when a send starts cannot overwrite the confirmed state', async () => {
      await settle()
      const stale = deferred()
      fetchRewardStateMock.mockReturnValue(stale.promise)
      await vi.advanceTimersByTimeAsync(10_000)
      window.dispatchEvent(new Event('online'))
      await settle()
      expect(fetchRewardStateMock).toHaveBeenCalledTimes(2)
      const send = deferred()
      confirmRewardEventsMock.mockReturnValue(send.promise)

      await reportCard('c1')
      stale.resolve({ balance: 99, remainder: 0 })
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 100 })

      send.resolve({
        state: { balance: 5, remainder: 400 },
        events: { [E1]: { outcome: 'recorded', payouts: [landedRow(E1, 'c1', 's1', 4900)] } }
      })
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 400 })
    })

    test('does not refetch on reconnect while a send is in flight', async () => {
      await settle()
      confirmRewardEventsMock.mockReturnValue(new Promise(() => {}))
      await reportCard('c1')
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
        await reportCard('c1')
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
      await reportCard('c1')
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
      await reportCard('c1')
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

      await reportCard('c1')
      await settle()

      expect(fetchRewardStateMock).toHaveBeenCalled()
    })

    test('keeps the predicted reward shown while a failed send waits to retry', async () => {
      await settle()
      confirmRewardEventsMock.mockRejectedValue(new Error('offline'))

      await reportCard('c1')
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 100 })
    })

    test('does not count a reward twice once the new state arrives while it is still predicted', async () => {
      await settle()
      const send = deferred()
      confirmRewardEventsMock.mockReturnValue(send.promise)
      await reportCard('c1')

      send.resolve({
        state: { balance: 5, remainder: 100 },
        events: { [E1]: { outcome: 'recorded', payouts: [landedRow(E1, 'c1', 's1', 4900)] } }
      })
      await settle()

      expect(store.shown).toEqual({ balance: 5, remainder: 100 })
    })
  })

  describe('retries', () => {
    test('a retry after the member signed out sends nothing', async () => {
      confirmRewardEventsMock.mockRejectedValue(new Error('offline'))
      await reportCard('c1')
      await settle()

      shared.session.user = undefined
      await vi.advanceTimersByTimeAsync(2_000)
      await settle()

      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
    })

    test('resends a failed batch after 2 seconds', async () => {
      confirmRewardEventsMock.mockRejectedValueOnce(new Error('offline'))
      confirmEverything()

      await reportCard('c1')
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
      await reportCard('c1')
      confirmRewardEventsMock.mockReset()
      confirmEverything()
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await settle()
      expect(done).not.toHaveBeenCalled()

      send.resolve(recorded([E1, 'recorded', [landedRow(E1, 'c1', 's1', 4900)]]))
      await settle()

      expect(done).toHaveBeenCalledOnce()
    })

    test('signing out predicts, signals and sends a report whose bucket loads within a second', async () => {
      await settle()
      const bucket = deferred()
      fetchRewardBucketMock.mockReturnValueOnce(bucket.promise)
      reportCard('c1')
      await flushPromises()
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await vi.advanceTimersByTimeAsync(999)
      expect(done).not.toHaveBeenCalled()

      bucket.resolve(NO_ROWS)
      await settle()

      expect(earned).toHaveBeenCalledOnce()
      expect(earned).toHaveBeenCalledWith(
        expect.objectContaining({ event: expect.objectContaining({ id: E1 }), amount: 200 })
      )
      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
      expect(confirmRewardEventsMock.mock.calls[0][0].map(({ id }) => id)).toEqual([E1])
      expect(done).toHaveBeenCalledOnce()
    })

    test('signing out sends a report unpredicted when its bucket load hangs, and a late load does not re-add it', async () => {
      await settle()
      const bucket = deferred()
      fetchRewardBucketMock.mockReturnValueOnce(bucket.promise)
      reportCard('c1')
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

    test('signing out with nothing unsent resolves without sending', async () => {
      const done = vi.fn()

      shared.events.signingOut.emit().then(done)
      await settle()

      expect(done).toHaveBeenCalledOnce()
      expect(confirmRewardEventsMock).not.toHaveBeenCalled()
    })

    test('a reset clears every bucket and event it held', async () => {
      await reportCard('c1')
      await settle()
      expect(readS1().events).toHaveLength(1)

      shared.events.reset.emit()

      expect(readS1()).toBeUndefined()
    })

    test('after a reset the next member loads buckets afresh', async () => {
      await store.preload(...S1_BUCKET)

      shared.events.reset.emit()
      await store.preload(...S1_BUCKET)

      expect(fetchRewardBucketMock).toHaveBeenCalledTimes(2)
    })

    test('a reset while a bucket is loading drops the event with no signal and no send', async () => {
      const bucket = deferred()
      fetchRewardBucketMock.mockReturnValue(bucket.promise)

      const reporting = reportCard('c1')
      await flushPromises()
      shared.events.reset.emit()
      bucket.resolve(NO_ROWS)
      await reporting
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(confirmRewardEventsMock).not.toHaveBeenCalled()
      expect(readS1()).toBeUndefined()
    })

    test('a report queued behind a bucket load never reaches the next member after sign-out and sign-in', async () => {
      await settle()
      const stale = deferred()
      fetchRewardBucketMock.mockReturnValueOnce(stale.promise)
      const queued = reportCard('c1')
      await flushPromises()

      shared.events.reset.emit()
      shared.session.user = { id: 'm2' }
      stale.resolve(NO_ROWS)
      await queued
      await settle()

      expect(earned).not.toHaveBeenCalled()
      expect(confirmRewardEventsMock).not.toHaveBeenCalled()
      expect(readS1()).toBeUndefined()
    })

    test('a report after a reset does not wait on the old queue', async () => {
      await settle()
      const stale = deferred()
      fetchRewardBucketMock.mockReturnValueOnce(stale.promise)
      reportCard('c1')
      await flushPromises()

      shared.events.reset.emit()
      shared.session.user = { id: 'm2' }
      await reportCard('c2')
      await settle()

      expect(earned.mock.calls.map(([reward]) => reward.event.id)).toEqual([E2])

      stale.resolve(NO_ROWS)
      await settle()

      expect(earned).toHaveBeenCalledOnce()
      expect(readS1().events.map(({ id }) => id)).toEqual([E2])
      expect(confirmRewardEventsMock.mock.calls.flatMap(([events]) => events)).toHaveLength(1)
    })

    test('a reset while a send is in flight leaves nothing held when it settles', async () => {
      await settle()
      const send = deferred()
      confirmRewardEventsMock.mockReturnValue(send.promise)
      await reportCard('c1')

      shared.events.reset.emit()
      send.resolve(recorded([E1, 'recorded', [landedRow(E1, 'c1', 's1', 4900)]]))
      await settle()

      expect(readS1()).toBeUndefined()
      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
    })

    test('a reset forgets the failed batch so no retry fires', async () => {
      confirmRewardEventsMock.mockRejectedValue(new Error('offline'))
      await reportCard('c1')
      await settle()

      shared.events.reset.emit()
      await vi.advanceTimersByTimeAsync(60_000)
      await settle()

      expect(confirmRewardEventsMock).toHaveBeenCalledOnce()
    })
  })
})
