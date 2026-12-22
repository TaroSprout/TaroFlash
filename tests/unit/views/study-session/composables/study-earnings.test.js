import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { shallowRef } from 'vue'
import { bonusClips, cleanSweep, roundCleared, scoreLadder } from '@shared/rewards'
import { useStudyRewardsPort } from '@/views/study-session/composables/use-study-rewards'
import { INITIAL } from '@/views/study-session/machine/session-state'
import { snapshotOf } from '@/composables/study-session/session-snapshot'
import { viewOf } from '@/views/study-session/machine/session-view'
import { recordOf } from '@/composables/study-session/session-progress'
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
      ownedCountOf: () => 0,
      grantItem: () => undefined
    })
  }
})

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: saveMock })
}))

vi.mock('@/stores/rewards', () => ({ useRewardStore: () => rewardStore }))

vi.mock('@/stores/paperclips', () => ({ usePaperclipStore: () => paperclipStore }))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => inventoryStore }))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: vi.fn(), success: vi.fn(), warn: vi.fn() })
}))

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => vi.fn(),
  useCloseStudySessionMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) }),
  useRecordRoundMutation: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined) }),
  useRunQuery: () => ({ refetch: vi.fn() })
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
      fetchBootstrap: () =>
        Promise.resolve({
          decks: [],
          cards: CARDS,
          top_up: [],
          run: { stage: 1, tier: 0, moons: [], rounds: [] }
        }),
      fetchCards: () => Promise.resolve(CARDS)
    },
    storage: { ...real.storage, read: () => stored },
    random: { ...real.random, uuid: () => 's1' }
  })
}

function makeSession() {
  const presented = shallowRef(INITIAL)
  const port = useStudyRewardsPort()
  let mounted

  async function open(stored) {
    mounted = mountSession({
      deck_ids: ['1'],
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

  return { presented, open, resume: open, send, review }
}

function clipsPaid({ presented }) {
  return bonusClips(viewOf(presented.value).round_outcome.bonuses)
}

async function passThenRegradeAgain() {
  saveMock.mockResolvedValueOnce('failed')
  const session = makeSession()
  await session.open(undefined)
  session.send({ type: 'intent', intent: { kind: 'deal' } })
  session.send({ type: 'intent', intent: { kind: 'start' } })
  session.send({ type: 'deal-in-done' })
  session.send({ type: 'flip-in-done' })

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
  vi.spyOn(Math, 'random').mockReturnValue(0)
})

afterEach(() => {
  while (apps.length > 0) apps.pop().unmount()
  vi.restoreAllMocks()
})

describe('a first pass stays in the score', () => {
  test('a pass re-graded to Again still banks its clips once the session ends', async () => {
    const session = await passThenRegradeAgain()

    expect(viewOf(session.presented.value).active_card).toBeUndefined()
    expect(clipsPaid(session)).toBe(30)
    expect(rewardStore.award.mock.calls).toEqual([
      [roundCleared, 'session:s1:cleared', 10],
      [cleanSweep, 'session:s1:clean-sweep', 10],
      [scoreLadder, 'session:s1:ladder', 10]
    ])
  })

  test('a refresh after the session ends shows the same score without banking it again', async () => {
    const live = await passThenRegradeAgain()
    const snapshot = JSON.parse(JSON.stringify(snapshotOf(recordOf(live.presented.value.session))))
    rewardStore.award.mockClear()

    const session = makeSession()
    await session.resume(snapshot)

    expect(clipsPaid(session)).toBe(30)
    expect(rewardStore.award).not.toHaveBeenCalled()
  })
})
