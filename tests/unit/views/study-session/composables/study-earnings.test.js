import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { FSRS, Rating, generatorParameters } from 'ts-fsrs'
import { passClip } from '@shared/rewards'
import { useSessionRecordStore } from '@/views/study-session/composables/session-record-store'
import { useSessionPorts } from '@/views/study-session/composables/session-effects'
import { useStudyRewards } from '@/views/study-session/composables/use-study-rewards'
import { drop, start } from '@/views/study-session/session-record'
import { grade, scheduleGrade } from '@/views/study-session/session-grading'
import { snapshotOf } from '@/views/study-session/session-snapshot'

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

const SCHEDULER = new FSRS(generatorParameters({ enable_fuzz: false }))

const S1_FIRST_THRESHOLD = 5

const CARDS = Array.from({ length: S1_FIRST_THRESHOLD + 1 }, (_, index) => ({
  id: index + 1,
  deck_id: 1,
  review: null
}))

function makeSession() {
  const rewards = useStudyRewards({ record: () => store.record.value })
  const ports = useSessionPorts({ award: rewards.award, exit: vi.fn() })
  const store = useSessionRecordStore({ ports, retry: vi.fn() })

  function open(stored) {
    const draft = { session_id: 's1', cards: CARDS, sides: {} }
    const at = new Date()

    store.dispatch({ type: 'opened', deck_ids: [1], stored })
    store.dispatch({ type: 'bootstrap-loaded', attempt: 1, decks: [], draft, at })
  }

  function resume(snapshot) {
    const rolls = snapshot.entries.map(() => 0)
    const at = new Date()

    open(snapshot)
    store.dispatch({ type: 'restore-loaded', attempt: 1, cards: CARDS, rolls, at })
  }

  function review(rating) {
    const scheduled = scheduleGrade(store.active_card.value, SCHEDULER, rating, new Date())

    store.dispatch((record) => grade(record, scheduled))
  }

  return { store, rewards, open, resume, review }
}

async function passThenRegradeAgain() {
  saveMock.mockResolvedValueOnce('failed')
  const session = makeSession()
  session.open(undefined)
  session.store.dispatch(start)

  for (let pass = 0; pass < S1_FIRST_THRESHOLD; pass++) session.review(Rating.Good)
  await flushPromises()
  session.store.dispatch((record) => drop(record, CARDS.at(-1).id))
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
  vi.restoreAllMocks()
})

describe('earnings never fall below what was paid', () => {
  test('a pass re-graded to Again keeps the clip it already paid', async () => {
    const { store, rewards } = await passThenRegradeAgain()

    expect(store.active_card.value).toBeUndefined()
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
    const snapshot = JSON.parse(JSON.stringify(snapshotOf(live.store.record.value)))
    rewardStore.award.mockClear()

    const { rewards, resume } = makeSession()
    resume(snapshot)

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
