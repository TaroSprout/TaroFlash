import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { onMounted, onScopeDispose, shallowRef } from 'vue'
import { passClip } from '@shared/rewards'
import { useSessionPorts } from '@/views/study-session/composables/use-session-ports'
import { useStudyRewards } from '@/views/study-session/composables/use-study-rewards'
import { createStudySession } from '@/views/study-session/session-engine'
import { createSessionPresenter } from '@/views/study-session/presenter-shell'
import { presentFrom } from '@/views/study-session/session-presenter'
import { UNOPENED } from '@/views/study-session/session-boot'
import { snapshotOf } from '@/views/study-session/session-snapshot'
import { viewOf } from '@/views/study-session/presenter-view'
import { recordOf } from '@/views/study-session/session-progress'
import { mountComposable } from '@tests/helpers/mount-composable'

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

const CARDS = Array.from({ length: S1_FIRST_THRESHOLD + 1 }, (_, index) => ({
  id: index + 1,
  deck_id: 1,
  review: null
}))

const apps = []

async function settle() {
  for (let tick = 0; tick < 4; tick++) await Promise.resolve()
}

function makeSession() {
  const presented = shallowRef(presentFrom(UNOPENED, new Date()))
  const rewards = useStudyRewards({ held_awards: () => viewOf(presented.value).held_awards })
  let dispatch

  async function open(stored) {
    const app = mountComposable(() => {
      const real = useSessionPorts({
        deck_ids: [1],
        ordering: () => 'sequential',
        award: rewards.award,
        exit: vi.fn()
      })
      const ports = {
        ...real,
        api: {
          ...real.api,
          fetchBootstrap: () => Promise.resolve({ decks: [], cards: CARDS }),
          fetchCards: () => Promise.resolve(CARDS)
        },
        storage: { ...real.storage, read: () => stored },
        random: { ...real.random, uuid: () => 's1' }
      }

      const engine = createStudySession({ deck_ids: [1] }, ports)
      const presenter = createSessionPresenter(engine, {
        session: engine.dispatch,
        fling: vi.fn(),
        sfx: vi.fn(),
        rewarding: rewards.isRewarding,
        clock: ports.clock
      })
      presented.value = presenter.getState()
      dispatch = engine.dispatch

      const unsubscribe = presenter.subscribe((next) => (presented.value = next))
      onMounted(() => presenter.dispatch({ type: 'intent', intent: { kind: 'open' } }))
      onScopeDispose(() => {
        unsubscribe()
        presenter.dispose()
        engine.dispose()
      })
    })
    apps.push(app)
    await settle()
  }

  function send(command) {
    dispatch(command)
  }

  function review(rating) {
    send({ type: 'grade', rating })
  }

  return { presented, rewards, open, resume: open, send, review }
}

async function passThenRegradeAgain() {
  saveMock.mockResolvedValueOnce('failed')
  const session = makeSession()
  await session.open(undefined)
  session.send({ type: 'start' })

  for (let pass = 0; pass < S1_FIRST_THRESHOLD; pass++) session.review(Rating.Good)
  await flushPromises()
  session.send({ type: 'card-removed', card_id: CARDS.at(-1).id })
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

describe('isRewarding', () => {
  test.each([[true], [false]])('reports the session_rewards gate when it is %s', (live) => {
    isLiveMock.mockReturnValue(live)
    const { rewards } = makeSession()

    expect(rewards.isRewarding()).toBe(live)
    expect(isLiveMock).toHaveBeenCalledWith('session_rewards', false)
  })
})
