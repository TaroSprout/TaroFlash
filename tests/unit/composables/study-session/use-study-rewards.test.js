import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowRef } from 'vue'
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

import { cardPassed, sessionCompletionBonus } from '@shared/rewards'
import { useStudyRewards } from '@/views/study-session/composables/use-study-rewards'
import { restore, seed, start } from '@/views/study-session/session-record'
import { grade, saveConfirmed, scheduleGrade } from '@/views/study-session/session-grading'
import { bonusLevelOf } from '@/views/study-session/session-progress'
import { restoreInputOf, snapshotOf } from '@/views/study-session/session-snapshot'

const NOW = new Date('2026-01-01T00:00:00Z')

function entry(card_id, { passed = true, difficulty = 1, save = 'saved' } = {}) {
  return { card_id, result: { card_id, passed }, review: { difficulty }, save }
}

function passes(count, options) {
  return Array.from({ length: count }, (_, index) => entry(index + 1, options))
}

function makeRecord(overrides = {}) {
  return {
    session_id: 's1',
    deck_ids: [1],
    queue: [1, 2, 3],
    phase: 'studying',
    entries: [],
    ...overrides
  }
}

describe('useStudyRewards', () => {
  let award
  let record
  let rewards

  beforeEach(() => {
    award = vi.fn()
    rewardStore.award = award
    rewardStore.balance = 10
    rewardStore.settled = true
    isLiveMock.mockReset().mockReturnValue(true)
    record = shallowRef(makeRecord())
    rewards = useStudyRewards({ record: () => record.value })
  })

  describe('award', () => {
    test.each([false, true])(
      'pays a clip under its pass-count occasion with recover %s',
      (recover) => {
        rewards.award({ kind: 'award-clip', count: 10, recover })

        expect(award).toHaveBeenCalledExactlyOnceWith(cardPassed, 'session:s1:passes:10', 1, {
          recover
        })
      }
    )

    test.each([false, true])(
      'pays the bonus level under the session occasion with recover %s',
      (recover) => {
        rewards.award({ kind: 'award-bonus', level: 3, recover })

        expect(award).toHaveBeenCalledExactlyOnceWith(sessionCompletionBonus, 'session:s1', 3, {
          recover
        })
      }
    )

    test("reads the session id from the record's current value", () => {
      record.value = makeRecord({ session_id: 's2' })

      rewards.award({ kind: 'award-clip', count: 5, recover: false })

      expect(award).toHaveBeenCalledWith(cardPassed, 'session:s2:passes:5', 1, { recover: false })
    })

    test.each([
      [{ kind: 'award-clip', count: 5, recover: false }],
      [{ kind: 'award-bonus', level: 2, recover: true }]
    ])('pays nothing for %o while session_rewards is not live', (effect) => {
      isLiveMock.mockReturnValue(false)

      rewards.award(effect)

      expect(award).not.toHaveBeenCalled()
    })

    test('checks the session_rewards capability with a false default', () => {
      rewards.award({ kind: 'award-clip', count: 5, recover: false })

      expect(isLiveMock).toHaveBeenCalledWith('session_rewards', false)
    })

    test('pays nothing before the record exists', () => {
      record.value = null

      rewards.award({ kind: 'award-clip', count: 5, recover: false })

      expect(award).not.toHaveBeenCalled()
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

    test('is zero before the record exists', () => {
      record.value = null

      expect(rewards.earnings.value).toEqual({ base: 0, bonus: 0, balance: 10, settled: true })
    })

    test('base is one clip per five passed entries', () => {
      record.value = makeRecord({ entries: passes(11) })

      expect(rewards.earnings.value).toMatchObject({ base: 2 })
    })

    test('base skips entries that did not pass', () => {
      const entries = [...passes(4), entry(5, { passed: false })]
      record.value = makeRecord({ entries })

      expect(rewards.earnings.value).toMatchObject({ base: 0 })
    })

    test.each(['pending', 'failed'])('base counts a pass whose save is %s', (save) => {
      record.value = makeRecord({ entries: passes(5, { save }) })

      expect(rewards.earnings.value).toMatchObject({ base: 1 })
    })

    test.each(['cover', 'studying', 'ending'])('carries no bonus in %s', (phase) => {
      record.value = makeRecord({ phase, entries: passes(5, { difficulty: 10 }) })

      expect(rewards.earnings.value).toMatchObject({ bonus: 0 })
    })

    test('carries the bonus level in the summary', () => {
      record.value = makeRecord({ phase: 'summary', entries: passes(10, { difficulty: 10 }) })

      expect(rewards.earnings.value).toEqual({ base: 2, bonus: 3, balance: 10, settled: true })
    })

    test('the bonus never exceeds three however many hard cards pass', () => {
      record.value = makeRecord({ phase: 'summary', entries: passes(510, { difficulty: 10 }) })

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
  })
})

describe('live and restored sessions agree', () => {
  const scheduler = new FSRS(generatorParameters({ enable_fuzz: false }))

  function studyLive(cards, rating) {
    const queue = cards.map((card) => card.id)
    const seeded = seed({ session_id: 's1', deck_ids: [1], queue, sides: {} }).record
    let record = start(seeded).record

    for (const card of cards) {
      const scheduled = scheduleGrade(card, scheduler, rating, NOW)

      record = grade(record, scheduled).record
      record = saveConfirmed(record, card.id).record
    }

    return record
  }

  function refetched(record, cards) {
    const reviews = new Map(record.entries.map((entry) => [entry.card_id, entry.review]))
    const entries = cards.map((card) => [card.id, { ...card, review: reviews.get(card.id) }])

    return new Map(entries)
  }

  test.each([Rating.Hard, Rating.Good, Rating.Easy])(
    'a refresh-restored session has the bonus level of the live one after %s grades',
    (rating) => {
      const cards = Array.from({ length: 5 }, (_, index) => ({
        id: index + 1,
        deck_id: 1,
        review: null
      }))

      const live = studyLive(cards, rating)
      const content = refetched(live, cards)
      const snapshot = snapshotOf(live)
      const input = restoreInputOf(snapshot, content, NOW)
      const restored = restore(input).record

      expect(live.phase).toBe('summary')
      expect(bonusLevelOf(restored)).toBe(bonusLevelOf(live))
    }
  )
})
