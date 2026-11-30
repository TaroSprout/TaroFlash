import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { shallowRef } from 'vue'
import { passClip } from '@shared/rewards'
import {
  useSessionEarnings,
  useStudyRewardsPort
} from '@/views/study-session/composables/use-study-rewards'
import { presentFrom } from '@/views/study-session/session-presenter'
import { UNOPENED } from '@/views/study-session/session-boot'
import { snapshotOf } from '@/views/study-session/session-snapshot'
import { viewOf } from '@/views/study-session/presenter-view'
import { recordOf } from '@/views/study-session/session-progress'
import { mountSession } from '@tests/helpers/session-harness'
import { settleMicrotasks } from '@tests/helpers/settle'

const { saveMock, rewardStore } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')

  return {
    saveMock: vi.fn(),
    rewardStore: reactive({ balance: 10, settled: true, award: () => 0 })
  }
})

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: saveMock })
}))

vi.mock('@/stores/rewards', () => ({ useRewardStore: () => rewardStore }))

const { isLiveMock } = vi.hoisted(() => ({ isLiveMock: vi.fn() }))

vi.mock('@/api/capabilities', () => ({ useCapabilities: () => ({ isLive: isLiveMock }) }))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: vi.fn(), success: vi.fn(), warn: vi.fn() })
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => vi.fn(),
  useCloseStudySessionMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) })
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
      fetchBootstrap: () => Promise.resolve({ decks: [], cards: CARDS }),
      fetchCards: () => Promise.resolve(CARDS)
    },
    storage: { ...real.storage, read: () => stored },
    random: { ...real.random, uuid: () => 's1' }
  })
}

function makeSession() {
  const presented = shallowRef(presentFrom(UNOPENED, new Date()))
  const port = useStudyRewardsPort()
  const rewards = {
    ...port,
    earnings: useSessionEarnings(() => viewOf(presented.value).held_awards, port.enabled)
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

describe('earnings never fall below what was paid', () => {
  test('a pass re-graded to Again keeps the clip it already paid', async () => {
    const { presented, rewards } = await passThenRegradeAgain()

    expect(viewOf(presented.value).active_card).toBeUndefined()
    expect(rewards.earnings.value.awards['study.pass_clip']).toBe(1)
    expect(rewardStore.award).toHaveBeenCalledExactlyOnceWith(
      passClip,
      'session:s1:passes:5',
      passClip.amount,
      { recover: false }
    )
  })

  test('a refresh after the re-grade keeps the paid clip without a live bonus', async () => {
    const live = await passThenRegradeAgain()
    const snapshot = JSON.parse(JSON.stringify(snapshotOf(recordOf(live.presented.value.session))))
    rewardStore.award.mockClear()

    const { rewards, resume } = makeSession()
    await resume(snapshot)

    expect(rewards.earnings.value.awards['study.pass_clip']).toBe(1)
    expect(rewardStore.award.mock.calls.map(([, , , options]) => options)).toEqual([
      { recover: true }
    ])
  })
})

describe('while session rewards are off', () => {
  test('a threshold pass pays nothing and the session shows no earnings', async () => {
    isLiveMock.mockReturnValue(false)
    const { rewards } = await passThenRegradeAgain()

    expect(rewardStore.award).not.toHaveBeenCalled()
    expect(rewards.earnings.value).toBeNull()
  })
})
