import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { FSRS, Rating, generatorParameters } from 'ts-fsrs'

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

vi.mock('@/api/reviews', () => ({
  useFlushDeckReviews: () => vi.fn(),
  useCloseStudySessionMutation: () => ({ mutate: vi.fn() })
}))

import { cardPassed, sessionCompletionBonus } from '@shared/rewards'
import { useStudyRewards } from '@/views/study-session/composables/use-study-rewards'
import { useSessionEngine } from '@/views/study-session/composables/session-engine'

const SESSION = 's1'

const IDENTITY = { session_id: SESSION, deck_ids: [1] }

function card(id, difficulty = 1) {
  return { id, review: { difficulty } }
}

function cardsNumbered(count, difficulty = 1) {
  return Array.from({ length: count }, (_, index) => card(index + 1, difficulty))
}

function passResults(cards) {
  return cards.map(({ id }) => ({ card_id: id, passed: true }))
}

describe('useStudyRewards', () => {
  let award
  let session_id
  let live_cards
  let rewards

  function passAll(cards, grade = Rating.Good) {
    for (const entry of cards) rewards.passed(entry, grade)
  }

  beforeEach(() => {
    award = vi.fn()
    rewardStore.award = award
    rewardStore.balance = 10
    rewardStore.settled = true
    isLiveMock.mockReset().mockReturnValue(true)
    session_id = ref(SESSION)
    live_cards = ref([])
    rewards = useStudyRewards({ session_id, cards: live_cards })
  })

  describe('passed', () => {
    test('the fifth first-pass awards one clip for that count', () => {
      passAll(cardsNumbered(5))

      expect(award).toHaveBeenCalledExactlyOnceWith(cardPassed, 'session:s1:passes:5', 1, {
        recover: false
      })
    })

    test('awards nothing before the fifth pass', () => {
      passAll(cardsNumbered(4))

      expect(award).not.toHaveBeenCalled()
    })

    test('awards again at the tenth pass under its own occasion', () => {
      passAll(cardsNumbered(10))

      expect(award.mock.calls.map(([, occasion]) => occasion)).toEqual([
        'session:s1:passes:5',
        'session:s1:passes:10'
      ])
    })

    test('an Again rating does not count toward a clip', () => {
      passAll(cardsNumbered(4))
      rewards.passed(card(5), Rating.Again)

      expect(award).not.toHaveBeenCalled()

      rewards.passed(card(6), Rating.Good)

      expect(award).toHaveBeenCalledOnce()
    })

    test('the same card passing again does not count', () => {
      passAll(cardsNumbered(4))
      rewards.passed(card(1), Rating.Easy)

      expect(award).not.toHaveBeenCalled()
    })

    test.each([Rating.Hard, Rating.Good, Rating.Easy])('a %s rating counts', (grade) => {
      passAll(cardsNumbered(5), grade)

      expect(award).toHaveBeenCalledOnce()
    })

    test('awards nothing while session_rewards is not live, though passes still count', () => {
      isLiveMock.mockReturnValue(false)
      passAll(cardsNumbered(5))

      expect(award).not.toHaveBeenCalled()

      isLiveMock.mockReturnValue(true)
      rewards.passed(card(6), Rating.Good)
      passAll(cardsNumbered(4).map(({ id }) => card(id + 10)))

      expect(award).toHaveBeenCalledExactlyOnceWith(cardPassed, 'session:s1:passes:10', 1, {
        recover: false
      })
    })

    test('checks the session_rewards capability with a false default', () => {
      passAll(cardsNumbered(5))

      expect(isLiveMock).toHaveBeenCalledWith('session_rewards', false)
    })
  })

  describe('finish', () => {
    test('awards the difficulty bonus under the session occasion', () => {
      passAll(cardsNumbered(5, 10))
      award.mockClear()

      rewards.finish()

      expect(award).toHaveBeenCalledExactlyOnceWith(sessionCompletionBonus, 'session:s1', 3, {
        recover: false
      })
    })

    test.each([
      [1, 1],
      [3.9, 1],
      [4, 2],
      [6.9, 2],
      [7, 3],
      [10, 3]
    ])('an average difficulty of %s pays a bonus of %s', (difficulty, expected) => {
      passAll(cardsNumbered(5, difficulty))
      award.mockClear()

      rewards.finish()

      expect(award).toHaveBeenCalledExactlyOnceWith(
        sessionCompletionBonus,
        'session:s1',
        expected,
        { recover: false }
      )
    })

    test('the bonus level follows the average difficulty across the passed cards', () => {
      passAll([card(1, 1), card(2, 7)])

      rewards.finish()

      expect(award).toHaveBeenCalledExactlyOnceWith(sessionCompletionBonus, 'session:s1', 2, {
        recover: false
      })
    })

    test('treats a card with no review as the minimum difficulty', () => {
      passAll([{ id: 1 }, card(2, 7)])

      rewards.finish()

      expect(award).toHaveBeenCalledExactlyOnceWith(sessionCompletionBonus, 'session:s1', 2, {
        recover: false
      })
    })

    test('awards no bonus when no card passed', () => {
      rewards.finish()

      expect(award).not.toHaveBeenCalled()
    })

    test('awards nothing while session_rewards is not live', () => {
      passAll(cardsNumbered(5, 10))
      award.mockClear()
      isLiveMock.mockReturnValue(false)

      rewards.finish()

      expect(award).not.toHaveBeenCalled()
    })
  })

  describe('restore', () => {
    test('re-awards every pass clip earned so far with recover', () => {
      const cards = cardsNumbered(12)

      rewards.restore({ cards: cards, results: passResults(cards), completed: false })

      expect(award.mock.calls).toEqual([
        [cardPassed, 'session:s1:passes:5', 1, { recover: true }],
        [cardPassed, 'session:s1:passes:10', 1, { recover: true }]
      ])
    })

    test('counts only cards that passed in the results', () => {
      const cards = cardsNumbered(6)
      const results = cards.map(({ id }) => ({ card_id: id, passed: id <= 4 }))

      rewards.restore({ cards: cards, results: results, completed: false })

      expect(award).not.toHaveBeenCalled()
    })

    test('ignores passed results for cards outside the restored list', () => {
      const cards = cardsNumbered(4)
      const results = [...passResults(cards), { card_id: 99, passed: true }]

      rewards.restore({ cards: cards, results: results, completed: false })

      expect(award).not.toHaveBeenCalled()
    })

    test('awards nothing while session_rewards is not live', () => {
      isLiveMock.mockReturnValue(false)
      const cards = cardsNumbered(5)

      rewards.restore({ cards: cards, results: passResults(cards), completed: false })

      expect(award).not.toHaveBeenCalled()
    })

    test('seeds the pass count so the next pass continues from it', () => {
      const cards = cardsNumbered(4)
      rewards.restore({ cards: cards, results: passResults(cards), completed: false })

      rewards.passed(card(50), Rating.Good)

      expect(award).toHaveBeenCalledExactlyOnceWith(cardPassed, 'session:s1:passes:5', 1, {
        recover: false
      })
    })

    test('a restored pass does not count again when re-rated', () => {
      const cards = cardsNumbered(4)
      rewards.restore({ cards: cards, results: passResults(cards), completed: false })

      rewards.passed(card(1), Rating.Good)

      expect(award).not.toHaveBeenCalled()
    })

    test('a completed restore re-awards the bonus under the session occasion with recover', () => {
      const cards = cardsNumbered(5, 10)

      rewards.restore({ cards, results: passResults(cards), completed: true })

      expect(award).toHaveBeenLastCalledWith(sessionCompletionBonus, 'session:s1', 3, {
        recover: true
      })
    })

    test('an unfinished restore awards no bonus', () => {
      const cards = cardsNumbered(5, 10)

      rewards.restore({ cards, results: passResults(cards), completed: false })

      expect(award).not.toHaveBeenCalledWith(
        sessionCompletionBonus,
        expect.anything(),
        expect.anything(),
        expect.anything()
      )
    })

    test('a completed restore awards nothing while session_rewards is not live', () => {
      isLiveMock.mockReturnValue(false)
      const cards = cardsNumbered(5, 10)

      rewards.restore({ cards, results: passResults(cards), completed: true })

      expect(award).not.toHaveBeenCalled()
    })

    test('a completed restore with no passed cards awards nothing', () => {
      rewards.restore({ cards: [], results: [], completed: true })

      expect(award).not.toHaveBeenCalled()
    })

    test('restoring discards the live bonus', () => {
      passAll(cardsNumbered(5, 10))
      rewards.finish()

      rewards.restore({ cards: [], results: [], completed: false })

      expect(rewards.earnings.value).toEqual({ base: 0, bonus: 0, balance: 10, settled: true })
    })
  })

  describe('earnings', () => {
    test('is null until the balance is known', () => {
      rewardStore.balance = undefined

      expect(rewards.earnings.value).toBeNull()
    })

    test('starts at zero with the shown balance', () => {
      expect(rewards.earnings.value).toEqual({ base: 0, bonus: 0, balance: 10, settled: true })
    })

    test('base is one clip per five first-passes', () => {
      passAll(cardsNumbered(11))

      expect(rewards.earnings.value).toMatchObject({ base: 2 })
    })

    test('includes the bonus once the session finishes', () => {
      passAll(cardsNumbered(10, 10))
      rewards.finish()

      expect(rewards.earnings.value).toEqual({ base: 2, bonus: 3, balance: 10, settled: true })
    })

    test('the bonus never exceeds three however many hard cards pass', () => {
      passAll(cardsNumbered(510, 10))
      rewards.finish()

      expect(rewards.earnings.value.bonus).toBe(3)
    })

    test.each([true, false])('passes the store settled flag through when it is %s', (settled) => {
      rewardStore.settled = settled

      expect(rewards.earnings.value.settled).toBe(settled)
    })

    test('follows the shown balance', () => {
      rewardStore.balance = 14

      expect(rewards.earnings.value).toMatchObject({ balance: 14 })
    })

    test('a completed restore rebuilds the base and the bonus', () => {
      const cards = cardsNumbered(10, 10)

      rewards.restore({ cards, results: passResults(cards), completed: true })

      expect(rewards.earnings.value).toEqual({ base: 2, bonus: 3, balance: 10, settled: true })
    })
  })

  describe('difficulty read at bonus time', () => {
    test("a new card's pass counts its post-review difficulty, not its blank pre-review one", () => {
      const before_review = { id: 1, review: { difficulty: 0 } }
      rewards.passed(before_review, Rating.Good)
      live_cards.value = [{ id: 1, review: { difficulty: 7 } }]

      rewards.finish()

      expect(rewards.earnings.value.bonus).toBe(3)
    })

    test('a pass whose card has left the live list keeps the difficulty it was recorded with', () => {
      rewards.passed(card(1, 7), Rating.Good)

      rewards.finish()

      expect(rewards.earnings.value.bonus).toBe(3)
    })
  })

  describe('live and restored sessions agree', () => {
    const scheduler = new FSRS(generatorParameters({ enable_fuzz: false }))

    function studyLive(raw_cards, grade) {
      let engine
      const live = useStudyRewards({ session_id, cards: () => engine.cards.value })
      engine = useSessionEngine({
        schedulerFor: () => scheduler,
        startingSideFor: () => 'front',
        orderCards: (queue) => queue,
        onChange: () => {},
        onEnded: () => live.finish()
      })
      engine.setCards(raw_cards, IDENTITY)
      engine.startSession({ silent: true })

      while (engine.active_card.value) {
        live.passed(engine.active_card.value, grade)
        engine.reviewCard(grade)
      }

      return { engine, live }
    }

    test('a refresh-restored session pays the same bonus level as the live one over the same reviews', async () => {
      const raw_cards = Array.from({ length: 5 }, (_, index) => ({
        id: index + 1,
        deck_id: 1,
        review: null
      }))

      const { engine, live } = studyLive(raw_cards, Rating.Hard)
      await vi.waitUntil(() => engine.state.value === 'summary')
      const restored = useStudyRewards({ session_id, cards: ref([]) })
      restored.restore({
        cards: engine.cards.value,
        results: engine.results.value,
        completed: true
      })

      expect(live.earnings.value.bonus).toBeGreaterThan(1)
      expect(restored.earnings.value.bonus).toBe(live.earnings.value.bonus)
    })

    test('a card edited before it is rated pays the bonus on its reviewed difficulty', async () => {
      let engine
      const live = useStudyRewards({ session_id, cards: () => engine.cards.value })
      engine = useSessionEngine({
        schedulerFor: () => scheduler,
        startingSideFor: () => 'front',
        orderCards: (queue) => queue,
        onChange: () => {},
        onEnded: () => live.finish()
      })
      engine.setCards([{ id: 1, deck_id: 1, review: null }], IDENTITY)
      engine.startSession({ silent: true })

      engine.updateCard(1, { front_text: 'Edited' })
      live.passed(engine.active_card.value, Rating.Hard)
      engine.reviewCard(Rating.Hard)
      await vi.waitUntil(() => engine.state.value === 'summary')

      const reviewed = engine.cards.value.find((c) => c.id === 1)
      expect(reviewed.review.difficulty).toBeGreaterThanOrEqual(4)
      expect(live.earnings.value.bonus).toBeGreaterThan(1)
    })
  })
})
