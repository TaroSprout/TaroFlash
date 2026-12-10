import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { provideStudySessionController } from '@/views/study-session/composables/session-controller'
import { settleMicrotasks } from '@tests/helpers/settle'
import { readStoredSnapshot } from '@/composables/study-session'

vi.mock('@/composables/card-prompts', () => ({
  useCardPrompts: () => ({ confirmDelete: vi.fn(), openMoveModal: vi.fn() })
}))

vi.mock('@/composables/card', () => ({
  useCardMutations: () => ({ moveCards: vi.fn() })
}))

const { bootstrap, sessionDecks } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { bootstrap: { resolve: null, restored: [] }, sessionDecks: ref([]) }
})

vi.mock('@/api/cards', () => ({
  useSessionBootstrapQuery: () => ({
    refetch: () => new Promise((resolve) => (bootstrap.resolve = resolve))
  }),
  useCardsByIdsQuery: () => ({
    refetch: () => Promise.resolve({ status: 'success', data: bootstrap.restored })
  }),
  useSaveCardMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) }),
  useDeleteCardsMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) })
}))

const { mockFlushDeckReviews, mockSaveReview } = vi.hoisted(() => ({
  mockFlushDeckReviews: vi.fn(),
  mockSaveReview: vi.fn().mockResolvedValue(undefined)
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => mockFlushDeckReviews,
  useSaveReviewMutation: () => ({ mutate: vi.fn(), mutateAsync: mockSaveReview }),
  useCloseStudySessionMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) }),
  useRecordRoundMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) }),
  useRunQuery: () => ({
    refetch: () => Promise.resolve({ status: 'success', data: { stage: 1, tier: 0 } })
  })
}))

vi.mock('@/views/study-session/composables/use-study-rewards', () => ({
  useStudyRewardsPort: () => ({
    award: vi.fn(),
    powerUps: () => ({ equipped: [], charges: {} })
  }),
  usePaperclipBalance: () => ref(null),
  useRoundLoadout: () => ref([])
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: vi.fn(), success: vi.fn(), warn: vi.fn() })
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))

function makeSessionDeck(overrides = {}) {
  return {
    id: 1,
    title: 'Deck',
    starting_side: 'front',
    shuffle: false,
    cover_config: null,
    card_attributes: null,
    desired_retention: 90,
    learning_steps: ['1m', '10m'],
    relearning_steps: ['10m'],
    leech_threshold: 8,
    max_interval: null,
    ...overrides
  }
}

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 1, front_text: 'Q', back_text: 'A', review: null, ...overrides }
}

async function bootSession(cards) {
  const decks = sessionDecks.value

  bootstrap.resolve({ status: 'success', data: { decks, cards } })
  await settleMicrotasks(10)
}

function seedSession(cards) {
  return bootSession(cards)
}

function landFling(context, grade) {
  context.dispatch({ type: 'intent', intent: { kind: 'grade', grade } })
  context.dispatch({ type: 'fling-landed' })
}

function intend(context, kind) {
  context.dispatch({ type: 'intent', intent: { kind } })
}

const mounted_apps = []

function makeController() {
  sessionDecks.value = [makeSessionDeck()]
  const onClosed = vi.fn()
  let controller

  const app = createApp({
    setup() {
      controller = provideStudySessionController({ deck_ids: [1], onClosed })
      return () => null
    }
  })
  app.mount(document.createElement('div'))
  mounted_apps.push(app)

  return { controller, onClosed, app }
}

beforeEach(() => {
  bootstrap.resolve = null
  bootstrap.restored = []
  mockSaveReview.mockReset().mockResolvedValue(undefined)
  sessionDecks.value = []
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  while (mounted_apps.length > 0) mounted_apps.pop().unmount()
})

describe('exiting the session', () => {
  test('clears the snapshot and closes', async () => {
    const { controller, onClosed } = makeController()
    await seedSession([makeCard({ id: 1 }), makeCard({ id: 2 })])
    await nextTick()

    intend(controller.context, 'exit')
    await nextTick()

    expect(readStoredSnapshot()).toBeUndefined()
    expect(onClosed).toHaveBeenCalledOnce()
  })

  test('a save settling after the exit leaves the snapshot cleared', async () => {
    let resolveSave
    mockSaveReview.mockReturnValueOnce(new Promise((resolve) => (resolveSave = resolve)))
    const { controller } = makeController()
    await seedSession([makeCard({ id: 1 }), makeCard({ id: 2 })])
    intend(controller.context, 'deal')
    intend(controller.context, 'start')
    controller.context.dispatch({ type: 'deal-in-done' })
    controller.context.dispatch({ type: 'flip-in-done' })
    landFling(controller.context, Rating.Good)
    await nextTick()

    intend(controller.context, 'exit')
    resolveSave()
    await flushPromises()
    await nextTick()

    expect(readStoredSnapshot()).toBeUndefined()
  })

  test('the stop hold expiring after the exit leaves the snapshot cleared', async () => {
    vi.useFakeTimers()
    mockSaveReview.mockReturnValueOnce(new Promise(() => {}))
    const { controller } = makeController()
    await seedSession([makeCard({ id: 1 }), makeCard({ id: 2 })])
    intend(controller.context, 'deal')
    intend(controller.context, 'start')
    controller.context.dispatch({ type: 'deal-in-done' })
    controller.context.dispatch({ type: 'flip-in-done' })
    landFling(controller.context, Rating.Good)
    intend(controller.context, 'dismiss')
    await nextTick()

    intend(controller.context, 'exit')
    await vi.advanceTimersByTimeAsync(1000)
    await nextTick()

    expect(readStoredSnapshot()).toBeUndefined()
  })

  test('unmounting during the stop hold cancels it', async () => {
    vi.useFakeTimers()
    mockSaveReview.mockReturnValueOnce(new Promise(() => {}))
    const { controller, app } = makeController()
    await seedSession([makeCard({ id: 1 }), makeCard({ id: 2 })])
    intend(controller.context, 'deal')
    intend(controller.context, 'start')
    controller.context.dispatch({ type: 'deal-in-done' })
    controller.context.dispatch({ type: 'flip-in-done' })
    landFling(controller.context, Rating.Good)
    intend(controller.context, 'dismiss')
    await nextTick()

    app.unmount()
    mounted_apps.pop()
    await vi.advanceTimersByTimeAsync(1000)

    expect(readStoredSnapshot().entries).toMatchObject([{ card_id: 1, save: 'pending' }])
  })
})
