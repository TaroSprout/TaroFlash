import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { FSRS, Rating, createEmptyCard, generatorParameters } from 'ts-fsrs'
import {
  useSessionPorts,
  useStudySession
} from '@/views/study-session/composables/use-study-session'
import { useActiveCardStudy } from '@/views/study-session/composables/active-card-study'
import { buildDeckResolution } from '@/views/study-session/deck-resolution'
import { withSetup } from '@tests/helpers/mount-composable'

const { saveMock, captured } = vi.hoisted(() => ({
  saveMock: vi.fn(),
  captured: { preview: null }
}))

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: saveMock })
}))

vi.mock('@/views/study-session/composables/rating-times', () => ({
  useRatingTimes: (preview) => {
    captured.preview = preview
    return { value: { bare: {}, label: {} } }
  }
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

const NOW = new Date('2026-03-01T12:00:00Z')

const FIXED_SCHEDULER = new FSRS(generatorParameters({ enable_fuzz: false }))

const DECKS = [{ id: 1, title: 'Deck' }]

const apps = []

async function makeSession(cards, stored) {
  const { result, unmount } = withSetup(() => {
    const store = useStudySession()
    const real = useSessionPorts({
      deck_ids: [1],
      ordering: () => 'sequential',
      award: vi.fn(),
      exit: vi.fn()
    })
    const ports = {
      ...real,
      api: {
        ...real.api,
        fetchBootstrap: () => Promise.resolve({ decks: DECKS, cards }),
        fetchCards: () => Promise.resolve(cards)
      },
      storage: { ...real.storage, read: () => stored },
      random: { ...real.random, uuid: () => 's1' }
    }
    const { dispatch } = store.connect([1], ports)
    const resolution = buildDeckResolution(() => store.decks.value)
    const study = useActiveCardStudy({ view: store, dispatch, resolution, clock: ports.clock })

    return { store, study, resolution }
  })
  apps.push(unmount)
  await flushPromises()

  return result
}

function reviewedOnce(prior) {
  return FIXED_SCHEDULER.next(prior, NOW, Rating.Good).card
}

function failedEntry(card_id, prior, review) {
  const result = { card_id, deck_id: 1, passed: true, rating: Rating.Good }

  return { card_id, result, review, prior, save: 'failed' }
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  saveMock.mockReset().mockResolvedValue('saved')
  captured.preview = null
})

afterEach(() => {
  while (apps.length > 0) apps.pop()()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('rating preview after a refresh re-serves a failed save', () => {
  test('previews the same review the grade schedules from', async () => {
    const prior = createEmptyCard(NOW)
    const landed = reviewedOnce(reviewedOnce(reviewedOnce(prior)))
    const card = { id: 1, deck_id: 1, review: landed }
    const { store, study } = await makeSession([card], {
      version: 2,
      session_id: 's1',
      deck_ids: [1],
      queue: [1],
      sides: {},
      entries: [failedEntry(1, prior, landed)],
      closed: false,
      completed: false
    })

    const previewed = captured.preview()[Rating.Good].card.due.getTime()

    study.gradeActiveCard(Rating.Good)

    const graded = store.record.value.entries.find((entry) => entry.card_id === 1)

    expect(new Date(graded.review.due).getTime()).toBe(previewed)
  })
})

describe('a re-served card opens on its starting side', () => {
  test('a flip before a failed save does not carry over when the card comes back', async () => {
    saveMock.mockResolvedValueOnce('failed')
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const cards = [1, 2, 3].map((id) => ({ id, deck_id: 1, review: null }))
    const { study, store } = await makeSession(cards)
    study.startSession()

    study.flipCurrentCard()
    expect(study.display_side.value).toBe('back')

    study.gradeActiveCard(Rating.Good)
    await flushPromises()
    study.gradeActiveCard(Rating.Good)

    expect(store.active_card.value?.id).toBe(1)
    expect(study.display_side.value).toBe('front')
  })
})
