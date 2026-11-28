import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { FSRS, Rating, State, generatorParameters } from 'ts-fsrs'

const { rewardStore, isLiveMock } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')

  return {
    rewardStore: reactive({ balance: 10, settled: true, award: () => 0 }),
    isLiveMock: vi.fn()
  }
})

vi.mock('@/stores/rewards', () => ({ useRewardStore: () => rewardStore }))

vi.mock('@/api/capabilities', () => ({ useCapabilities: () => ({ isLive: isLiveMock }) }))

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: () => Promise.resolve('saved') })
}))

vi.mock('@/stores/notice-store', () => ({ useNoticeStore: () => ({ error: vi.fn() }) }))

vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn() }))

import { closeCall, hotStreak, passClip } from '@shared/rewards'
import { seedOf, seededRandom } from '@/utils/study-rewards/targets'
import { useStudyRewards } from '@/views/study-session/composables/use-study-rewards'
import { useSessionEngine } from '@/views/study-session/composables/session-engine'

const SESSION = 's1'
const S1_THRESHOLDS = [5, 11, 17, 24]
const S1_STREAK_TARGET = 10

function card(id, state = State.New) {
  return { id, review: { state } }
}

function cardsNumbered(count, from = 1) {
  return Array.from({ length: count }, (_, index) => card(index + from))
}

function passResults(cards) {
  return cards.map(({ id }) => ({ card_id: id, passed: true }))
}

describe('useStudyRewards', () => {
  let award
  let session_id
  let retrievability
  let rewards

  function setup() {
    return useStudyRewards({
      session_id,
      retrievabilityOf: (entry) => retrievability.get(entry.id)
    })
  }

  function passAll(cards, grade = Rating.Good) {
    for (const entry of cards) rewards.passed(entry, grade)
  }

  function closeCallCard(id, value = 0.6) {
    retrievability.set(id, value)

    return card(id, State.Review)
  }

  function callsFor(reward) {
    return award.mock.calls.filter(([awarded]) => awarded === reward)
  }

  function occasionsFor(reward) {
    return callsFor(reward).map(([, occasion]) => occasion)
  }

  beforeEach(() => {
    award = vi.fn()
    rewardStore.award = award
    rewardStore.balance = 10
    rewardStore.settled = true
    isLiveMock.mockReset().mockReturnValue(true)
    session_id = ref(SESSION)
    retrievability = new Map()
    rewards = setup()
  })

  describe('pass clips', () => {
    test("the session's first hidden threshold awards one clip for that count", () => {
      passAll(cardsNumbered(S1_THRESHOLDS[0]))

      expect(callsFor(passClip)).toEqual([[passClip, 'session:s1:passes:5', 1, { recover: false }]])
    })

    test('awards nothing before the first threshold', () => {
      passAll(cardsNumbered(S1_THRESHOLDS[0] - 1))

      expect(callsFor(passClip)).toEqual([])
    })

    test('re-rolls the gap after each clip, each under its own occasion', () => {
      passAll(cardsNumbered(24))

      expect(occasionsFor(passClip)).toEqual([
        'session:s1:passes:5',
        'session:s1:passes:11',
        'session:s1:passes:17',
        'session:s1:passes:24'
      ])
    })

    test('another session rolls its own thresholds', () => {
      session_id.value = 's2'

      passAll(cardsNumbered(13))

      expect(occasionsFor(passClip)).toEqual(['session:s2:passes:7', 'session:s2:passes:13'])
    })

    test('an Again rating does not count toward a clip', () => {
      passAll(cardsNumbered(4))
      rewards.passed(card(5), Rating.Again)

      expect(callsFor(passClip)).toEqual([])

      rewards.passed(card(6), Rating.Good)

      expect(occasionsFor(passClip)).toEqual(['session:s1:passes:5'])
    })

    test('the same card passing again does not count', () => {
      passAll(cardsNumbered(4))
      rewards.passed(card(1), Rating.Easy)

      expect(callsFor(passClip)).toEqual([])
    })

    test.each([Rating.Hard, Rating.Good, Rating.Easy])('a %s rating counts', (grade) => {
      passAll(cardsNumbered(5), grade)

      expect(callsFor(passClip)).toHaveLength(1)
    })

    test('awards nothing while session_rewards is not live, though passes still count', () => {
      isLiveMock.mockReturnValue(false)
      passAll(cardsNumbered(5))

      expect(award).not.toHaveBeenCalled()

      isLiveMock.mockReturnValue(true)
      passAll(cardsNumbered(6, 6))

      expect(callsFor(passClip)).toEqual([
        [passClip, 'session:s1:passes:11', 1, { recover: false }]
      ])
    })

    test('checks the session_rewards capability with a false default', () => {
      passAll(cardsNumbered(5))

      expect(isLiveMock).toHaveBeenCalledWith('session_rewards', false)
    })
  })

  describe('close call', () => {
    test('passing a review card below 0.7 retrievability awards a close call', () => {
      rewards.passed(closeCallCard(1, 0.69), Rating.Good)

      expect(callsFor(closeCall)).toEqual([
        [closeCall, 'session:s1:close-call:1', 1, { recover: false }]
      ])
    })

    test('reads the state whether it is stored as a number or a name', () => {
      retrievability.set(1, 0.5)
      rewards.passed({ id: 1, review: { state: 'Review' } }, Rating.Good)

      expect(occasionsFor(closeCall)).toEqual(['session:s1:close-call:1'])
    })

    test.each([0.7, 0.9])('a retrievability of %s is no close call', (value) => {
      rewards.passed(closeCallCard(1, value), Rating.Good)

      expect(callsFor(closeCall)).toEqual([])
    })

    test('an unknown retrievability is no close call', () => {
      rewards.passed(card(1, State.Review), Rating.Good)

      expect(callsFor(closeCall)).toEqual([])
    })

    test.each([
      ['new', State.New],
      ['learning', State.Learning],
      ['relearning', State.Relearning]
    ])('a %s card never earns a close call', (_, state) => {
      retrievability.set(1, 0.1)
      rewards.passed(card(1, state), Rating.Good)

      expect(callsFor(closeCall)).toEqual([])
    })

    test('a card with no review never earns a close call', () => {
      retrievability.set(1, 0.1)
      rewards.passed({ id: 1 }, Rating.Good)

      expect(callsFor(closeCall)).toEqual([])
    })

    test('an Again rating earns no close call', () => {
      rewards.passed(closeCallCard(1), Rating.Again)

      expect(callsFor(closeCall)).toEqual([])
    })

    test('stops at two close calls a session', () => {
      passAll([closeCallCard(1), closeCallCard(2), closeCallCard(3)])

      expect(occasionsFor(closeCall)).toEqual([
        'session:s1:close-call:1',
        'session:s1:close-call:2'
      ])
    })

    test('a repeat pass of a card already passed this session earns no close call', () => {
      rewards.passed(card(1, State.Review), Rating.Good)
      rewards.passed(closeCallCard(1), Rating.Good)

      expect(callsFor(closeCall)).toEqual([])
    })

    test('awards nothing while session_rewards is not live', () => {
      isLiveMock.mockReturnValue(false)

      rewards.passed(closeCallCard(1), Rating.Good)

      expect(award).not.toHaveBeenCalled()
    })
  })

  describe('hot streak', () => {
    test("the session's hidden run of passes awards a hot streak", () => {
      passAll(cardsNumbered(S1_STREAK_TARGET - 1))

      expect(callsFor(hotStreak)).toEqual([])

      rewards.passed(card(S1_STREAK_TARGET), Rating.Good)

      expect(callsFor(hotStreak)).toEqual([
        [hotStreak, 'session:s1:hot-streak', 1, { recover: false }]
      ])
    })

    test('an Again rating restarts the run from zero', () => {
      passAll(cardsNumbered(S1_STREAK_TARGET - 1))
      rewards.passed(card(99), Rating.Again)
      passAll(cardsNumbered(S1_STREAK_TARGET - 1, 20))

      expect(callsFor(hotStreak)).toEqual([])

      rewards.passed(card(50), Rating.Good)

      expect(callsFor(hotStreak)).toHaveLength(1)
    })

    test('an Again rating on a card already passed restarts the run too', () => {
      passAll(cardsNumbered(S1_STREAK_TARGET - 1))
      rewards.passed(card(1), Rating.Again)
      rewards.passed(card(50), Rating.Good)

      expect(callsFor(hotStreak)).toEqual([])
    })

    test('a repeat pass neither counts toward the run nor breaks it', () => {
      passAll(cardsNumbered(5))
      passAll([card(1), card(2), card(3), card(4)])

      expect(callsFor(hotStreak)).toEqual([])

      passAll(cardsNumbered(S1_STREAK_TARGET - 5, 6))

      expect(callsFor(hotStreak)).toHaveLength(1)
    })

    test('pays once per session however long the run', () => {
      passAll(cardsNumbered(40))

      expect(callsFor(hotStreak)).toHaveLength(1)
    })

    test('pays once even when a second run reaches the target', () => {
      passAll(cardsNumbered(S1_STREAK_TARGET))
      rewards.passed(card(99), Rating.Again)
      passAll(cardsNumbered(S1_STREAK_TARGET, 20))

      expect(callsFor(hotStreak)).toHaveLength(1)
    })

    test('awards nothing while session_rewards is not live', () => {
      isLiveMock.mockReturnValue(false)

      passAll(cardsNumbered(S1_STREAK_TARGET))

      expect(award).not.toHaveBeenCalled()
    })
  })

  describe('one swipe earning several awards', () => {
    test('awards each one separately, none deferred to a later card', () => {
      rewards.passed(card(1), Rating.Good)
      rewards.passed(card(2), Rating.Again)
      passAll(cardsNumbered(S1_STREAK_TARGET - 1, 3))
      award.mockClear()

      rewards.passed(closeCallCard(50), Rating.Good)

      expect(award.mock.calls).toEqual([
        [passClip, 'session:s1:passes:11', 1, { recover: false }],
        [closeCall, 'session:s1:close-call:1', 1, { recover: false }],
        [hotStreak, 'session:s1:hot-streak', 1, { recover: false }]
      ])
    })
  })

  describe('no finish bonus', () => {
    test('exposes no finish step', () => {
      expect(rewards).not.toHaveProperty('finish')
    })

    test('awards nothing but pass clips, close calls and hot streaks over a whole session', () => {
      passAll([...cardsNumbered(30), closeCallCard(40)])

      const awarded = new Set(award.mock.calls.map(([reward]) => reward))

      expect(awarded).toEqual(new Set([passClip, closeCall, hotStreak]))
    })
  })

  describe('restore', () => {
    test('re-awards every pass clip earned so far with recover', () => {
      const cards = cardsNumbered(12)

      rewards.restore({ cards, results: passResults(cards) })

      expect(callsFor(passClip)).toEqual([
        [passClip, 'session:s1:passes:5', 1, { recover: true }],
        [passClip, 'session:s1:passes:11', 1, { recover: true }]
      ])
    })

    test('counts only cards that passed in the results', () => {
      const cards = cardsNumbered(6)
      const results = cards.map(({ id }) => ({ card_id: id, passed: id <= 4 }))

      rewards.restore({ cards, results })

      expect(callsFor(passClip)).toEqual([])
    })

    test('ignores passed results for cards outside the restored list', () => {
      const cards = cardsNumbered(4)
      const results = [...passResults(cards), { card_id: 99, passed: true }]

      rewards.restore({ cards, results })

      expect(callsFor(passClip)).toEqual([])
    })

    test('seeds the pass count so the next pass continues from it', () => {
      const cards = cardsNumbered(4)
      rewards.restore({ cards, results: passResults(cards) })

      rewards.passed(card(50), Rating.Good)

      expect(callsFor(passClip)).toEqual([[passClip, 'session:s1:passes:5', 1, { recover: false }]])
    })

    test('a restored pass does not count again when re-rated', () => {
      const cards = cardsNumbered(4)
      rewards.restore({ cards, results: passResults(cards) })

      rewards.passed(card(1), Rating.Good)

      expect(callsFor(passClip)).toEqual([])
    })

    test('rebuilds an earned hot streak by replaying the results, with recover', () => {
      const cards = cardsNumbered(S1_STREAK_TARGET)

      rewards.restore({ cards, results: passResults(cards) })

      expect(callsFor(hotStreak)).toEqual([
        [hotStreak, 'session:s1:hot-streak', 1, { recover: true }]
      ])
    })

    test('a failed result in the replay restarts the run', () => {
      const cards = cardsNumbered(S1_STREAK_TARGET + 1)
      const results = cards.map(({ id }) => ({ card_id: id, passed: id !== 2 }))

      rewards.restore({ cards, results })

      expect(callsFor(hotStreak)).toEqual([])
    })

    test('the live run continues from the replayed one', () => {
      const cards = cardsNumbered(5)
      rewards.restore({ cards, results: passResults(cards) })

      passAll(cardsNumbered(S1_STREAK_TARGET - 5, 20))

      expect(callsFor(hotStreak)).toEqual([
        [hotStreak, 'session:s1:hot-streak', 1, { recover: false }]
      ])
    })

    test('a saved paid hot streak is re-awarded with recover though the results never reach it', () => {
      const cards = cardsNumbered(2)

      rewards.restore({
        cards,
        results: passResults(cards),
        rewards: { hot_streak_run: 2, hot_streak_paid: true }
      })

      expect(callsFor(hotStreak)).toEqual([
        [hotStreak, 'session:s1:hot-streak', 1, { recover: true }]
      ])
      expect(rewards.earnings.value.hot_streaks).toBe(1)
    })

    test('a saved run is restored exactly, overriding the replay', () => {
      const cards = cardsNumbered(S1_STREAK_TARGET)

      rewards.restore({
        cards,
        results: passResults(cards),
        rewards: { hot_streak_run: 3, hot_streak_paid: false }
      })

      expect(callsFor(hotStreak)).toEqual([])

      passAll(cardsNumbered(S1_STREAK_TARGET - 4, 20))

      expect(callsFor(hotStreak)).toEqual([])

      rewards.passed(card(50), Rating.Good)

      expect(callsFor(hotStreak)).toEqual([
        [hotStreak, 'session:s1:hot-streak', 1, { recover: false }]
      ])
    })

    test('a saved paid streak does not pay again live', () => {
      rewards.restore({
        cards: [],
        results: [],
        rewards: { hot_streak_run: 0, hot_streak_paid: true }
      })
      award.mockClear()

      passAll(cardsNumbered(S1_STREAK_TARGET))

      expect(callsFor(hotStreak)).toEqual([])
    })

    test('a rewards slice without streak fields falls back to replaying the results', () => {
      const cards = cardsNumbered(S1_STREAK_TARGET)

      rewards.restore({ cards, results: passResults(cards), rewards: { close_call_card_ids: [] } })

      expect(callsFor(hotStreak)).toEqual([
        [hotStreak, 'session:s1:hot-streak', 1, { recover: true }]
      ])
    })

    test('a saved pass list wins over the results, so a pending save re-served after refresh is no new pass', () => {
      session_id.value = 's2'
      const live = setup()
      const cards = cardsNumbered(5)
      for (const entry of cards) live.passed(entry, Rating.Good)
      const durable = passResults(cards.slice(0, 4))
      const restored = setup()

      restored.restore({ cards, results: durable, rewards: live.snapshot() })
      award.mockClear()
      restored.passed(card(5), Rating.Good)

      expect(award).not.toHaveBeenCalled()
      expect(restored.snapshot()).toMatchObject({
        pass_card_ids: [1, 2, 3, 4, 5],
        hot_streak_run: 5
      })

      restored.passed(card(6), Rating.Good)

      expect(occasionsFor(hotStreak)).toEqual(['session:s2:hot-streak'])
      expect(callsFor(passClip)).toEqual([])

      restored.passed(card(7), Rating.Good)

      expect(occasionsFor(passClip)).toEqual(['session:s2:passes:7'])
    })

    test('a saved pass list re-awards its pass clips with recover', () => {
      rewards.restore({
        cards: [],
        results: [],
        rewards: { pass_card_ids: cardsNumbered(5).map(({ id }) => id) }
      })

      expect(callsFor(passClip)).toEqual([[passClip, 'session:s1:passes:5', 1, { recover: true }]])
    })

    test.each([
      ['a non-array pass list', { pass_card_ids: 'oops' }],
      ['a pass list holding non-numbers', { pass_card_ids: ['1'] }],
      ['a non-array close-call list', { close_call_card_ids: 3 }],
      ['a non-number run', { hot_streak_run: '2' }],
      ['a non-boolean paid flag', { hot_streak_paid: 'yes' }],
      ['a slice that is not an object', 'broken']
    ])('%s falls back to the results instead of throwing', (_, slice) => {
      const cards = cardsNumbered(S1_STREAK_TARGET)

      rewards.restore({ cards, results: passResults(cards), rewards: slice })

      expect(rewards.earnings.value).toMatchObject({ pass_clips: 1, hot_streaks: 1 })
      expect(rewards.snapshot().pass_card_ids).toHaveLength(S1_STREAK_TARGET)
    })

    test('a malformed close-call list restores no close calls', () => {
      rewards.restore({ cards: [], results: [], rewards: { close_call_card_ids: { 0: 1 } } })

      expect(rewards.earnings.value.close_calls).toBe(0)
    })

    test('re-awards the persisted close calls with recover', () => {
      const cards = cardsNumbered(2)

      rewards.restore({
        cards,
        results: passResults(cards),
        rewards: { close_call_card_ids: [1, 2] }
      })

      expect(callsFor(closeCall)).toEqual([
        [closeCall, 'session:s1:close-call:1', 1, { recover: true }],
        [closeCall, 'session:s1:close-call:2', 1, { recover: true }]
      ])
    })

    test('persisted close calls count toward the session cap', () => {
      rewards.restore({ cards: [], results: [], rewards: { close_call_card_ids: [1, 2] } })
      award.mockClear()

      rewards.passed(closeCallCard(3), Rating.Good)

      expect(callsFor(closeCall)).toEqual([])
    })

    test('a persisted close-call card re-rated after restore earns no second close call', () => {
      rewards.restore({ cards: [], results: [], rewards: { close_call_card_ids: [3] } })
      award.mockClear()

      rewards.passed(closeCallCard(3), Rating.Good)

      expect(callsFor(closeCall)).toEqual([])
    })

    test('a snapshot without a rewards slice restores no close calls', () => {
      const cards = cardsNumbered(2)

      rewards.restore({ cards, results: passResults(cards) })

      expect(callsFor(closeCall)).toEqual([])
      expect(rewards.earnings.value.close_calls).toBe(0)
    })

    test('awards nothing while session_rewards is not live', () => {
      isLiveMock.mockReturnValue(false)
      const cards = cardsNumbered(S1_STREAK_TARGET)

      rewards.restore({ cards, results: passResults(cards), rewards: { close_call_card_ids: [1] } })

      expect(award).not.toHaveBeenCalled()
    })

    test('restoring twice re-rolls nothing', () => {
      const cards = cardsNumbered(24)
      const session = { cards, results: passResults(cards), rewards: { close_call_card_ids: [3] } }

      rewards.restore(session)
      const first = [...award.mock.calls]
      award.mockClear()
      setup().restore(session)

      expect(award.mock.calls).toEqual(first)
    })

    test('restoring discards the live earnings', () => {
      passAll([...cardsNumbered(12), closeCallCard(40)])

      rewards.restore({ cards: [], results: [] })

      expect(rewards.earnings.value).toEqual({
        pass_clips: 0,
        close_calls: 0,
        hot_streaks: 0,
        balance: 10,
        settled: true
      })
    })
  })

  describe('snapshot', () => {
    test('starts with no passes, close calls or run', () => {
      expect(rewards.snapshot()).toEqual({
        pass_card_ids: [],
        close_call_card_ids: [],
        hot_streak_run: 0,
        hot_streak_paid: false
      })
    })

    test('lists the cards passed this session', () => {
      passAll([card(4), card(5)])
      rewards.passed(card(6), Rating.Again)

      expect(rewards.snapshot().pass_card_ids).toEqual([4, 5])
    })

    test('lists the cards that earned a close call', () => {
      passAll([closeCallCard(4), card(5), closeCallCard(9)])

      expect(rewards.snapshot().close_call_card_ids).toEqual([4, 9])
    })

    test('carries the current run and whether the hot streak has paid', () => {
      passAll(cardsNumbered(S1_STREAK_TARGET))
      rewards.passed(card(99), Rating.Again)
      passAll(cardsNumbered(3, 20))

      expect(rewards.snapshot()).toMatchObject({ hot_streak_run: 3, hot_streak_paid: true })
    })

    test('round-trips through restore', () => {
      passAll([closeCallCard(4), closeCallCard(9)])
      const snapshot = rewards.snapshot()
      const restored = setup()

      restored.restore({ cards: [], results: [], rewards: snapshot })

      expect(restored.snapshot()).toEqual(snapshot)
    })
  })

  describe('earnings', () => {
    test('is null until the balance is known', () => {
      rewardStore.balance = undefined

      expect(rewards.earnings.value).toBeNull()
    })

    test('starts at zero with the shown balance', () => {
      expect(rewards.earnings.value).toEqual({
        pass_clips: 0,
        close_calls: 0,
        hot_streaks: 0,
        balance: 10,
        settled: true
      })
    })

    test('counts each award type earned this session', () => {
      passAll([...cardsNumbered(16), closeCallCard(40)])

      expect(rewards.earnings.value).toEqual({
        pass_clips: 3,
        close_calls: 1,
        hot_streaks: 1,
        balance: 10,
        settled: true
      })
    })

    test.each([true, false])('passes the store settled flag through when it is %s', (settled) => {
      rewardStore.settled = settled

      expect(rewards.earnings.value.settled).toBe(settled)
    })

    test('follows the shown balance', () => {
      rewardStore.balance = 14

      expect(rewards.earnings.value).toMatchObject({ balance: 14 })
    })

    test('a restore rebuilds every count', () => {
      const cards = cardsNumbered(12)

      rewards.restore({ cards, results: passResults(cards), rewards: { close_call_card_ids: [1] } })

      expect(rewards.earnings.value).toEqual({
        pass_clips: 2,
        close_calls: 1,
        hot_streaks: 1,
        balance: 10,
        settled: true
      })
    })
  })

  describe('live and restored sessions agree', () => {
    test('a refresh-restored session rebuilds the same earnings as the live one', async () => {
      const scheduler = new FSRS(generatorParameters({ enable_fuzz: false }))
      const raw_cards = Array.from({ length: 12 }, (_, index) => ({
        id: index + 1,
        deck_id: 1,
        review: null
      }))
      const live = useStudyRewards({
        session_id,
        retrievabilityOf: (entry) => scheduler.get_retrievability(entry.review, new Date(), false)
      })
      const engine = useSessionEngine({
        schedulerFor: () => scheduler,
        startingSideFor: () => 'front',
        orderCards: (queue) => queue,
        sessionId: () => SESSION,
        onChange: () => {},
        onEnded: () => {}
      })
      engine.setCards(raw_cards)
      engine.startSession({ silent: true })

      while (engine.active_card.value) {
        live.passed(engine.active_card.value, Rating.Good)
        engine.reviewCard(Rating.Good)
      }

      await vi.waitUntil(() => engine.state.value === 'summary')
      const restored = setup()
      restored.restore({
        cards: engine.cards.value,
        results: engine.results.value,
        rewards: live.snapshot()
      })

      expect(live.earnings.value).toMatchObject({ pass_clips: 2, hot_streaks: 1 })
      expect(restored.earnings.value).toEqual(live.earnings.value)
    })
  })

  describe('a typical 20-card session', () => {
    const SESSIONS = 1000
    const CARDS = 20
    const PASS_RATE = 0.85
    const OVERDUE_SHARE = 0.05
    const OVERDUE_RETRIEVABILITY = 0.6

    function simulate(id) {
      const random = seededRandom(seedOf(`outcomes:${id}`))
      session_id.value = id
      const session = setup()

      for (let index = 1; index <= CARDS; index++) {
        const overdue = random() < OVERDUE_SHARE
        const pass_chance = overdue ? OVERDUE_RETRIEVABILITY : PASS_RATE
        const grade = random() < pass_chance ? Rating.Good : Rating.Again
        retrievability.set(index, overdue ? OVERDUE_RETRIEVABILITY : 0.9)

        session.passed(card(index, State.Review), grade)
      }

      const { pass_clips, close_calls, hot_streaks } = session.earnings.value

      return pass_clips + close_calls + hot_streaks
    }

    test('earns 3 to 3.5 clips on average at an 85% pass rate with 5% overdue cards', () => {
      const ids = Array.from({ length: SESSIONS }, (_, index) => `simulated-${index}`)
      const total = ids.reduce((sum, id) => sum + simulate(id), 0)
      const average = total / SESSIONS

      expect(average).toBeGreaterThanOrEqual(3)
      expect(average).toBeLessThanOrEqual(3.5)
    })
  })
})
