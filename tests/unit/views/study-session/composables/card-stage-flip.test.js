import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { computed } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { withSetup } from '@tests/helpers/mount-composable'
import {
  useSessionPorts,
  useStudySession
} from '@/views/study-session/composables/use-study-session'
import { useActiveCardStudy } from '@/views/study-session/composables/active-card-study'
import { useCardStage } from '@/views/study-session/composables/card-stage'
import { buildDeckResolution } from '@/views/study-session/deck-resolution'

const { saveMock } = vi.hoisted(() => ({ saveMock: vi.fn() }))

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: saveMock })
}))

vi.mock('@/views/study-session/composables/rating-times', () => ({
  useRatingTimes: () => ({ value: { bare: {}, label: {} } })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: vi.fn(), success: vi.fn(), warn: vi.fn() })
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => vi.fn(),
  useCloseStudySessionMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) })
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn(), emitHoverSfx: vi.fn() }))

vi.mock('@/api/cards', () => ({
  useSessionBootstrapQuery: () => ({ refetch: vi.fn() }),
  useCardsByIdsQuery: () => ({ refetch: vi.fn() })
}))

let unmount

async function makeSession(ids) {
  const cards = ids.map((id) => ({ id, deck_id: 1, review: null }))

  const { result, unmount: teardown } = withSetup(() => {
    const store = useStudySession()
    const real = useSessionPorts({
      deck_ids: [1],
      ordering: () => 'sequential',
      award: vi.fn(),
      exit: vi.fn()
    })
    const ports = {
      ...real,
      api: { ...real.api, fetchBootstrap: () => Promise.resolve({ decks: [], cards }) },
      storage: { ...real.storage, read: () => undefined }
    }
    const { dispatch } = store.connect([1], ports)
    const resolution = buildDeckResolution(() => store.decks.value)
    const study = useActiveCardStudy({ view: store, dispatch, resolution, clock: ports.clock })
    const stage = useCardStage({
      active_card: store.active_card,
      next_card: store.next_card,
      study,
      announcer: {
        current: computed(() => null),
        settle: vi.fn(),
        drained: () => Promise.resolve()
      }
    })

    return { store, dispatch, study, stage }
  })
  unmount = teardown

  await flushPromises()
  result.study.startSession()

  return result
}

function deferredSave() {
  let settle
  const pending = new Promise((resolve) => {
    settle = resolve
  })

  return { pending, settle }
}

async function rateThroughFlip({ stage }) {
  const reviewing = stage.onCardReviewed(Rating.Good)
  await flushPromises()
  stage.onNextCardFlipped()
  await reviewing
}

function rateWithoutFlip({ stage }) {
  const tracker = { settled: false }

  stage.onCardReviewed(Rating.Good).then(() => {
    tracker.settled = true
  })

  return tracker
}

function entryFor(store, card_id) {
  return store.record.value.entries.find((entry) => entry.card_id === card_id)
}

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue('saved')
})

afterEach(() => {
  unmount?.()
  unmount = null
  vi.restoreAllMocks()
})

describe('the next card changes while its intro flip is pending', () => {
  test('a failed save re-served mid-flip queues behind the incoming card, leaving its flip alone', async () => {
    const first_save = deferredSave()
    saveMock.mockReturnValueOnce(first_save.pending)
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const session = await makeSession([1, 2, 3])

    await rateThroughFlip(session)
    const reviewing = rateWithoutFlip(session)
    await flushPromises()

    first_save.settle('failed')
    await flushPromises()

    expect(entryFor(session.store, 2)).toBeDefined()
    expect(session.store.active_card.value?.id).toBe(3)
    expect(session.store.next_card.value?.id).toBe(1)
    expect(reviewing.settled).toBe(false)

    session.stage.onNextCardFlipped()
    await flushPromises()

    expect(reviewing.settled).toBe(true)
  })

  test('dropping the incoming card mid-flip keeps the grade already made', async () => {
    const session = await makeSession([1, 2, 3])
    const reviewing = rateWithoutFlip(session)
    await flushPromises()

    session.dispatch({ type: 'card-removed', card_id: 2 })
    await flushPromises()

    expect(reviewing.settled).toBe(true)
    expect(entryFor(session.store, 1)).toBeDefined()
  })

  test('dropping the incoming card mid-flip settles without grading its successor', async () => {
    const session = await makeSession([1, 2, 3])
    const reviewing = rateWithoutFlip(session)
    await flushPromises()

    session.dispatch({ type: 'card-removed', card_id: 2 })
    await flushPromises()

    expect(reviewing.settled).toBe(true)
    expect(session.store.active_card.value?.id).toBe(3)
    expect(entryFor(session.store, 3)).toBeUndefined()
  })
})
