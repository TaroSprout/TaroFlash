import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { shallowRef } from 'vue'
import { sessionScore } from '@shared/rewards'
import {
  useSessionEarnings,
  useStudyRewardsPort
} from '@/views/study-session/composables/use-study-rewards'
import { INITIAL } from '@/views/study-session/session-state'
import { snapshotOf } from '@/views/study-session/session-snapshot'
import { viewOf } from '@/views/study-session/session-view'
import { recordOf } from '@/views/study-session/session-progress'
import { mountSession } from '@tests/helpers/session-harness'
import { settleMicrotasks } from '@tests/helpers/settle'

const { saveMock, rewardStore, paperclipStore, inventoryStore } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')

  return {
    saveMock: vi.fn(),
    rewardStore: reactive({ award: () => 0 }),
    paperclipStore: reactive({ balance: 10 }),
    inventoryStore: reactive({
      startingLoadout: [],
      loadoutReady: () => Promise.resolve(),
      ownedCountOf: () => 0
    })
  }
})

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: saveMock })
}))

vi.mock('@/stores/rewards', () => ({ useRewardStore: () => rewardStore }))

vi.mock('@/stores/paperclips', () => ({ usePaperclipStore: () => paperclipStore }))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => inventoryStore }))

const { isLiveMock } = vi.hoisted(() => ({ isLiveMock: vi.fn() }))

vi.mock('@/api/capabilities', () => ({ useCapabilities: () => ({ isLive: isLiveMock }) }))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: vi.fn(), success: vi.fn(), warn: vi.fn() })
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => vi.fn(),
  useCloseStudySessionMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) }),
  useRecordRoundMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) })
}))

vi.mock('@/api/cards', () => ({
  useSessionBootstrapQuery: () => ({ refetch: vi.fn() }),
  useCardsByIdsQuery: () => ({ refetch: vi.fn() }),
  useSaveCardMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) }),
  useDeleteCardsMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) })
}))

const S1_FIRST_THRESHOLD = 5

const OTHER_DECK_ID = 2

const CARDS = Array.from({ length: S1_FIRST_THRESHOLD + 1 }, (_, index) => ({
  id: index + 1,
  deck_id: 1,
  review: null
}))

const apps = []

function storedPorts(stored) {
  return (real) => ({
    ...real,
    api: {
      ...real.api,
      fetchBootstrap: () => Promise.resolve({ decks: [], cards: CARDS, top_up: [] }),
      fetchCards: () => Promise.resolve(CARDS)
    },
    storage: { ...real.storage, read: () => stored },
    random: { ...real.random, uuid: () => 's1' }
  })
}

function makeSession() {
  const presented = shallowRef(INITIAL)
  const port = useStudyRewardsPort()
  const rewards = {
    ...port,
    earnings: useSessionEarnings(() => viewOf(presented.value).session_clips, port.enabled)
  }
  let mounted

  async function open(stored) {
    mounted = mountSession({
      deck_ids: [1],
      presented,
      rewards: port,
      adapt: storedPorts(stored)
    })
    apps.push(mounted.app)
    await settleMicrotasks()
  }

  function send(input) {
    mounted.dispatch(input)
  }

  function review(rating) {
    mounted.grade(rating)
  }

  return { presented, rewards, open, resume: open, send, review }
}

async function passThenRegradeAgain() {
  saveMock.mockResolvedValueOnce('failed')
  const session = makeSession()
  await session.open(undefined)
  session.send({ type: 'intent', intent: { kind: 'start' } })

  for (let pass = 0; pass < S1_FIRST_THRESHOLD; pass++) session.review(Rating.Good)
  await flushPromises()
  session.send({ type: 'cards-moved', card_ids: [CARDS.at(-1).id], deck_id: OTHER_DECK_ID })
  session.review(Rating.Again)
  await flushPromises()

  return session
}

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue('saved')
  rewardStore.award = vi.fn()
  isLiveMock.mockReset().mockReturnValue(true)
  vi.spyOn(Math, 'random').mockReturnValue(0)
})

afterEach(() => {
  while (apps.length > 0) apps.pop().unmount()
  vi.restoreAllMocks()
})

describe('a first pass stays in the score', () => {
  test('a pass re-graded to Again still banks its clips once the session ends', async () => {
    const { presented, rewards } = await passThenRegradeAgain()

    expect(viewOf(presented.value).active_card).toBeUndefined()
    expect(rewards.earnings.value.awards['study.session_score']).toBe(7)
    expect(rewardStore.award).toHaveBeenCalledExactlyOnceWith(sessionScore, 'session:s1:score', 7)
  })

  test('a refresh after the session ends shows the same score without banking it again', async () => {
    const live = await passThenRegradeAgain()
    const snapshot = JSON.parse(JSON.stringify(snapshotOf(recordOf(live.presented.value.session))))
    rewardStore.award.mockClear()

    const { rewards, resume } = makeSession()
    await resume(snapshot)

    expect(rewards.earnings.value.awards['study.session_score']).toBe(7)
    expect(rewardStore.award).not.toHaveBeenCalled()
  })
})

describe('while session rewards are off', () => {
  test('a finished session banks nothing and shows no earnings', async () => {
    isLiveMock.mockReturnValue(false)
    const { rewards } = await passThenRegradeAgain()

    expect(rewardStore.award).not.toHaveBeenCalled()
    expect(rewards.earnings.value).toBeNull()
  })
})
