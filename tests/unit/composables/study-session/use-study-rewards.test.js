import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { Rating } from 'ts-fsrs'

const { rewardStore, isLiveMock, restoredEarnings, sessionEarningsSpy } = await vi.hoisted(
  async () => {
    const { ref, reactive } = await import('vue')
    const restoredEarnings = ref(undefined)

    return {
      rewardStore: reactive({ balance: 10, award: () => 0 }),
      isLiveMock: vi.fn(),
      restoredEarnings,
      sessionEarningsSpy: vi.fn(() => ({ data: restoredEarnings }))
    }
  }
)

vi.mock('@/stores/rewards', () => ({ useRewardStore: () => rewardStore }))

vi.mock('@/api/capabilities', () => ({ useCapabilities: () => ({ isLive: isLiveMock }) }))

vi.mock('@/api/rewards', () => ({ useSessionEarningsQuery: sessionEarningsSpy }))

import { cardPassed, sessionCompletionBonus } from '@shared/rewards'
import { useStudyRewards } from '@/views/study-session/composables/use-study-rewards'

const SESSION = 's1'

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
  let restored_into_summary
  let rewards

  function passAll(cards, grade = Rating.Good) {
    for (const entry of cards) rewards.passed(entry, grade)
  }

  beforeEach(() => {
    award = vi.fn()
    rewardStore.award = award
    rewardStore.balance = 10
    isLiveMock.mockReset().mockReturnValue(true)
    restoredEarnings.value = undefined
    sessionEarningsSpy.mockClear()
    session_id = ref(SESSION)
    restored_into_summary = ref(false)
    rewards = useStudyRewards({ session_id, restored_into_summary })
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
      const hard = cardsNumbered(5, 10)
      passAll(hard)
      award.mockClear()

      rewards.finish()

      expect(award).toHaveBeenCalledExactlyOnceWith(sessionCompletionBonus, 'session:s1', 1, {
        recover: false
      })
    })

    test('the bonus is one clip per 45 points of difficulty above 1, floored', () => {
      passAll(cardsNumbered(10, 10))
      award.mockClear()

      rewards.finish()

      expect(award).toHaveBeenCalledWith(sessionCompletionBonus, 'session:s1', 2, {
        recover: false
      })
    })

    test('treats a card with no review as the minimum difficulty', () => {
      passAll(Array.from({ length: 5 }, (_, index) => ({ id: index + 1 })))
      award.mockClear()

      rewards.finish()

      expect(award).not.toHaveBeenCalled()
    })

    test('awards no bonus when difficulty adds up to less than a clip', () => {
      passAll(cardsNumbered(4, 10))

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

      expect(award).toHaveBeenLastCalledWith(sessionCompletionBonus, 'session:s1', 1, {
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

    test('a completed restore with no bonus earned awards only the pass clips', () => {
      const cards = cardsNumbered(5)

      rewards.restore({ cards, results: passResults(cards), completed: true })

      expect(award.mock.calls.map(([rule]) => rule)).toEqual([cardPassed])
    })

    test('restoring discards the live bonus', () => {
      passAll(cardsNumbered(5, 10))
      rewards.finish()

      rewards.restore({ cards: [], results: [], completed: false })

      expect(rewards.earnings.value).toEqual({ base: 0, bonus: 0, balance: 10 })
    })
  })

  describe('earnings', () => {
    test('is null until the balance is known', () => {
      rewardStore.balance = undefined

      expect(rewards.earnings.value).toBeNull()
    })

    test('starts at zero with the shown balance', () => {
      expect(rewards.earnings.value).toEqual({ base: 0, bonus: 0, balance: 10 })
    })

    test('base is one clip per five first-passes', () => {
      passAll(cardsNumbered(11))

      expect(rewards.earnings.value).toMatchObject({ base: 2 })
    })

    test('includes the bonus once the session finishes', () => {
      passAll(cardsNumbered(10, 10))
      rewards.finish()

      expect(rewards.earnings.value).toEqual({ base: 2, bonus: 2, balance: 10 })
    })

    test('caps the bonus at the session bonus cap', () => {
      const cards = cardsNumbered(505 + 5, 10)
      passAll(cards)
      award.mockClear()

      rewards.finish()

      expect(award).toHaveBeenCalledExactlyOnceWith(
        sessionCompletionBonus,
        'session:s1',
        sessionCompletionBonus.cap,
        { recover: false }
      )
      expect(rewards.earnings.value.bonus).toBe(sessionCompletionBonus.cap)
    })

    test('follows the shown balance', () => {
      rewardStore.balance = 14

      expect(rewards.earnings.value).toMatchObject({ balance: 14 })
    })

    test('reads the server row when restored into a finished summary', () => {
      restored_into_summary.value = true
      restoredEarnings.value = { base: 3, bonus: 4 }

      expect(rewards.earnings.value).toEqual({ base: 3, bonus: 4, balance: 10 })
    })

    test('is null in a restored summary until the server row arrives', () => {
      restored_into_summary.value = true

      expect(rewards.earnings.value).toBeNull()
    })
  })

  describe('restored earnings query', () => {
    function queriedSessionId() {
      const getter = sessionEarningsSpy.mock.calls.at(-1)[0]

      return getter()
    }

    test('asks for the session once restored into a summary with rewards live', () => {
      restored_into_summary.value = true

      expect(queriedSessionId()).toBe(SESSION)
    })

    test('does not ask while the session is live', () => {
      expect(queriedSessionId()).toBeUndefined()
    })

    test('does not ask when session_rewards is not live', () => {
      restored_into_summary.value = true
      isLiveMock.mockReturnValue(false)

      expect(queriedSessionId()).toBeUndefined()
    })
  })
})
