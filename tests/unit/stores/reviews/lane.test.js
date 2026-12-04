import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { reactive } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { pluck } from '@tests/helpers/pluck'

const { shared, saveMock, invalidateMock } = vi.hoisted(() => ({
  shared: {},
  saveMock: vi.fn(),
  invalidateMock: vi.fn()
}))

vi.mock('@/api/reviews/db', () => ({ saveReview: saveMock }))

vi.mock('@pinia/colada', async (importOriginal) => ({
  ...(await importOriginal()),
  useQueryCache: () => ({ invalidateQueries: invalidateMock })
}))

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

import { reviewOp, useReviewsStore } from '@/stores/reviews'
import { reviewsDomain } from '@/stores/reviews/domain'
import { parseOp } from '@/stores/reviews/ops'
import { useSyncEngine } from '@/stores/sync'
import { webStorage } from '@/stores/sync/device-storage'
import { createOutbox } from '@/stores/sync/outbox'
import { clearDeviceStorage, trackDeviceStorage } from '@tests/helpers/device-storage'

const { add: addToOutbox, read: readOutbox } = createOutbox('reviews', parseOp, webStorage)

function rating(card_id, deck_id = 3) {
  const review = new Date(Date.UTC(2026, 0, 1, 10, card_id))

  return {
    card_id,
    deck_id,
    session_id: 's1',
    card: {
      due: new Date(Date.UTC(2026, 0, 2)),
      stability: 2.5,
      difficulty: 5,
      elapsed_days: 0,
      scheduled_days: 1,
      learning_steps: 0,
      reps: 1,
      lapses: 0,
      state: 1,
      last_review: review
    },
    log: {
      rating: 3,
      state: 0,
      due: new Date(Date.UTC(2026, 0, 1)),
      stability: 2.5,
      difficulty: 5,
      elapsed_days: 0,
      last_elapsed_days: 0,
      scheduled_days: 1,
      learning_steps: 0,
      review
    }
  }
}

describe('reviews lane', () => {
  let engine
  let reviews
  let lane
  let storage

  function start() {
    setActivePinia(createPinia())
    engine = useSyncEngine()
    reviews = useReviewsStore()
    lane = engine.register(reviewsDomain(() => {}))
  }

  function settle() {
    return storage.settled()
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    await clearDeviceStorage()
    storage = trackDeviceStorage()
    shared.session.user = { id: 'm1' }
    shared.session.ensureResolved = async () => true
    saveMock.mockReset().mockResolvedValue(undefined)
    invalidateMock.mockReset()
  })

  afterEach(async () => {
    await storage.settled()
    engine?.$dispose()
    engine = undefined
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  test('sends one rating per save, in the order they were saved', async () => {
    start()
    await settle()

    void reviews.save(rating(1))
    void reviews.save(rating(2))
    void reviews.save(rating(3))
    await settle()

    expect(pluck(saveMock.mock.calls, 0)).toEqual([1, 2, 3])
    expect(saveMock).toHaveBeenCalledWith(1, rating(1).card, rating(1).log, 's1')
    expect(await readOutbox('m1')).toEqual([])
  })

  test('a failed send keeps the rating queued and retries it', async () => {
    saveMock.mockRejectedValueOnce(new Error('offline'))
    start()
    await settle()

    void reviews.save(rating(1))
    await settle()

    expect(lane.ops.value).toEqual([reviewOp(rating(1))])
    expect(await readOutbox('m1')).toEqual([reviewOp(rating(1))])

    await vi.advanceTimersByTimeAsync(2_000)
    await settle()

    expect(pluck(saveMock.mock.calls, 0)).toEqual([1, 1])
    expect(lane.ops.value).toEqual([])
  })

  test('ratings stored in an earlier page-life send on sign-in without a new save', async () => {
    shared.session.user = undefined
    await addToOutbox('m1', reviewOp(rating(1)))
    await addToOutbox('m1', reviewOp(rating(2)))
    start()
    await settle()

    expect(saveMock).not.toHaveBeenCalled()

    shared.session.user = { id: 'm1' }
    shared.events.signedIn.emit()
    await settle()

    expect(pluck(saveMock.mock.calls, 0)).toEqual([1, 2])
    expect(await readOutbox('m1')).toEqual([])
  })

  test('sign-out waits for queued ratings to send', async () => {
    const pending = Promise.withResolvers()
    saveMock.mockReturnValueOnce(pending.promise)
    start()
    await settle()
    void reviews.save(rating(1))
    const done = vi.fn()

    shared.events.signingOut.emit().then(done)
    await settle()
    expect(done).not.toHaveBeenCalled()

    pending.resolve()
    await settle()

    expect(done).toHaveBeenCalledOnce()
    expect(await readOutbox('m1')).toEqual([])
  })

  test('a second member does not see the first member’s ratings', async () => {
    saveMock.mockRejectedValue(new Error('offline'))
    start()
    await settle()
    void reviews.save(rating(1))
    await settle()

    shared.session.user = { id: 'm2' }
    shared.events.reset.emit()
    saveMock.mockReset().mockResolvedValue(undefined)
    shared.events.signedIn.emit()
    await settle()

    expect(lane.ops.value).toEqual([])
    expect(saveMock).not.toHaveBeenCalled()
    expect(await readOutbox('m1')).toEqual([reviewOp(rating(1))])
  })

  describe('refreshing deck queries', () => {
    function refreshedKeys() {
      return invalidateMock.mock.calls.map(([filters]) => filters)
    }

    function refreshOf(deck_ids) {
      return [
        ...deck_ids.flatMap((deck_id) => [{ key: ['deck', deck_id] }, { key: ['cards', deck_id] }]),
        { key: ['decks'], exact: true }
      ]
    }

    test('refreshes once when the queued ratings have all been sent, not once per rating', async () => {
      start()
      await settle()

      void reviews.save(rating(1, 3))
      void reviews.save(rating(2, 3))
      void reviews.save(rating(3, 4))
      await settle()

      expect(saveMock).toHaveBeenCalledTimes(3)
      expect(refreshedKeys()).toEqual(refreshOf([3, 4]))
    })

    test('does not refresh while a rating is still waiting to send', async () => {
      saveMock.mockRejectedValueOnce(new Error('offline'))
      start()
      await settle()

      void reviews.save(rating(1, 3))
      await settle()

      expect(invalidateMock).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(2_000)
      await settle()

      expect(refreshedKeys()).toEqual(refreshOf([3]))
    })

    test('refreshes only the decks whose ratings were sent since the last refresh', async () => {
      start()
      await settle()
      void reviews.save(rating(1, 3))
      await settle()
      invalidateMock.mockReset()

      void reviews.save(rating(2, 4))
      await settle()

      expect(refreshedKeys()).toEqual(refreshOf([4]))
    })

    test('ratings stored in an earlier page-life refresh their decks once sent', async () => {
      await addToOutbox('m1', reviewOp(rating(1, 3)))
      await addToOutbox('m1', reviewOp(rating(2, 5)))
      start()
      await settle()

      expect(pluck(saveMock.mock.calls, 0)).toEqual([1, 2])
      expect(refreshedKeys()).toEqual(refreshOf([3, 5]))
    })
  })
})
