import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue'
import { hotStreakTarget } from '@/utils/study-rewards/targets'
import type { PersistedRewards } from '@/composables/study-session'
import type { CardReviewResult } from '@type/study-session'

type HotStreakSnapshot = Pick<PersistedRewards, 'hot_streak_run' | 'hot_streak_paid'>

export function useHotStreak(session_id: MaybeRefOrGetter<string>) {
  const run = ref(0)
  const paid = ref(false)

  const earned = computed(() => (paid.value ? 1 : 0))

  function extend(): boolean {
    run.value += 1

    if (paid.value) return false

    const session = toValue(session_id)

    if (run.value < hotStreakTarget(session)) return false

    paid.value = true

    return true
  }

  function reset(): void {
    run.value = 0
  }

  function replay(results: readonly CardReviewResult[]): void {
    const seen = new Set<number>()

    for (const result of results) {
      if (!result.passed) reset()
      else if (!seen.has(result.card_id)) extend()

      if (result.passed) seen.add(result.card_id)
    }
  }

  function restore(results: readonly CardReviewResult[], saved: HotStreakSnapshot = {}): void {
    run.value = 0
    paid.value = false

    replay(results)

    run.value = saved.hot_streak_run ?? run.value
    paid.value = saved.hot_streak_paid ?? paid.value
  }

  function snapshot(): Required<HotStreakSnapshot> {
    return { hot_streak_run: run.value, hot_streak_paid: paid.value }
  }

  return { earned, extend, reset, restore, snapshot }
}
