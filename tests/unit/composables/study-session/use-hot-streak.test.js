import { describe, test, expect, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { useHotStreak } from '@/views/study-session/composables/use-hot-streak'

const S1_TARGET = 10

function extendTimes(streak, times) {
  return Array.from({ length: times }, () => streak.extend())
}

function passed(card_id) {
  return { card_id, passed: true }
}

function failed(card_id) {
  return { card_id, passed: false }
}

describe('useHotStreak', () => {
  let session_id
  let streak

  beforeEach(() => {
    session_id = ref('s1')
    streak = useHotStreak(session_id)
  })

  test('pays on the pass that reaches the seeded target', () => {
    const paid = extendTimes(streak, S1_TARGET)

    expect(paid.indexOf(true)).toBe(S1_TARGET - 1)
    expect(streak.earned.value).toBe(1)
  })

  test('follows the live session id', () => {
    session_id.value = 's2'

    const paid = extendTimes(streak, 6)

    expect(paid.at(-1)).toBe(true)
  })

  test('a reset restarts the run from zero', () => {
    extendTimes(streak, S1_TARGET - 1)
    streak.reset()

    expect(streak.snapshot()).toEqual({ hot_streak_run: 0, hot_streak_paid: false })
    expect(extendTimes(streak, S1_TARGET - 1)).not.toContain(true)
  })

  test('pays once per session', () => {
    extendTimes(streak, S1_TARGET)
    streak.reset()

    expect(extendTimes(streak, S1_TARGET * 2)).not.toContain(true)
  })

  test('snapshot carries the run and whether it paid', () => {
    extendTimes(streak, S1_TARGET + 2)

    expect(streak.snapshot()).toEqual({ hot_streak_run: S1_TARGET + 2, hot_streak_paid: true })
  })

  describe('restore', () => {
    test('uses the saved run and paid flag exactly', () => {
      const results = Array.from({ length: S1_TARGET }, (_, index) => passed(index + 1))

      streak.restore(results, { hot_streak_run: 4, hot_streak_paid: false })

      expect(streak.snapshot()).toEqual({ hot_streak_run: 4, hot_streak_paid: false })
    })

    test('replays the results when nothing was saved', () => {
      const results = Array.from({ length: S1_TARGET + 1 }, (_, index) => passed(index + 1))

      streak.restore(results)

      expect(streak.snapshot()).toEqual({ hot_streak_run: S1_TARGET + 1, hot_streak_paid: true })
    })

    test('the replay restarts the run on a failed result', () => {
      streak.restore([passed(1), passed(2), failed(3), passed(4)])

      expect(streak.snapshot()).toEqual({ hot_streak_run: 1, hot_streak_paid: false })
    })

    test('the replay skips a repeat pass without breaking the run', () => {
      streak.restore([passed(1), passed(2), passed(1), passed(3)])

      expect(streak.snapshot().hot_streak_run).toBe(3)
    })

    test('a saved field missing falls back to the replayed value', () => {
      const results = Array.from({ length: S1_TARGET }, (_, index) => passed(index + 1))

      streak.restore(results, { hot_streak_run: 2 })

      expect(streak.snapshot()).toEqual({ hot_streak_run: 2, hot_streak_paid: true })
    })

    test('discards the live run and paid flag', () => {
      extendTimes(streak, S1_TARGET)

      streak.restore([])

      expect(streak.snapshot()).toEqual({ hot_streak_run: 0, hot_streak_paid: false })
    })
  })
})
