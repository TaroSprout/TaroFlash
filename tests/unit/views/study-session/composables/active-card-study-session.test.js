import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { FSRS, Rating, createEmptyCard, generatorParameters } from 'ts-fsrs'
import { useSessionRecordStore } from '@/views/study-session/composables/session-record-store'
import { useSessionEffects } from '@/views/study-session/composables/session-effects'
import { useActiveCardStudy } from '@/views/study-session/composables/active-card-study'
import { restore, seed } from '@/views/study-session/session-record'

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

const NOW = new Date('2026-03-01T12:00:00Z')

const SCHEDULER = new FSRS(generatorParameters({ enable_fuzz: false }))

function makeSession(cards) {
  const content = new Map(cards.map((card) => [card.id, card]))
  const store = useSessionRecordStore({
    content: () => content,
    run: (effects) => runner.run(effects),
    onChange: () => undefined
  })
  const runner = useSessionEffects({
    dispatch: store.dispatch,
    record: () => store.record.value,
    award: vi.fn(),
    announce: vi.fn()
  })
  const study = useActiveCardStudy({
    store,
    content: () => content,
    resolution: { schedulerFor: () => SCHEDULER, startingSideFor: () => 'front' },
    handoff: {
      awaitFlip: vi.fn().mockResolvedValue(undefined),
      startHandoff: vi.fn(),
      endHandoff: vi.fn()
    },
    drained: vi.fn().mockResolvedValue(undefined)
  })

  return { store, study }
}

function reviewedOnce(prior) {
  return SCHEDULER.next(prior, NOW, Rating.Good).card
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
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('rating preview after a refresh re-serves a failed save', () => {
  test('previews the same review the grade schedules from', async () => {
    const prior = createEmptyCard(NOW)
    const landed = reviewedOnce(reviewedOnce(reviewedOnce(prior)))
    const card = { id: 1, deck_id: 1, review: landed }
    const { store, study } = makeSession([card])
    store.commit(
      restore({
        session_id: 's1',
        deck_ids: [1],
        queue: [1],
        sides: {},
        entries: [failedEntry(1, prior, landed)],
        closed: false,
        completed: false,
        rolls: [0]
      })
    )
    study.startSession({ silent: true })

    const previewed = captured.preview()[Rating.Good].card.due.getTime()

    await study.onCardReviewed(Rating.Good)

    const graded = store.record.value.entries.find((entry) => entry.card_id === 1)

    expect(new Date(graded.review.due).getTime()).toBe(previewed)
  })
})

describe('a re-served card opens on its starting side', () => {
  test('a flip before a failed save does not carry over when the card comes back', async () => {
    saveMock.mockResolvedValueOnce('failed')
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const cards = [1, 2, 3].map((id) => ({ id, deck_id: 1, review: null }))
    const { store, study } = makeSession(cards)
    store.commit(seed({ session_id: 's1', deck_ids: [1], queue: [1, 2, 3], sides: {} }))
    study.startSession({ silent: true })

    study.flipCurrentCard()
    expect(study.display_side.value).toBe('back')

    await study.onCardReviewed(Rating.Good)
    await flushPromises()
    await study.onCardReviewed(Rating.Good)

    expect(store.active_card.value?.id).toBe(1)
    expect(study.display_side.value).toBe('front')
  })
})
