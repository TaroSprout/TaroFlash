import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { Rating, type Grade } from 'ts-fsrs'
import {
  closeCall,
  hotStreak,
  occasion,
  passClip,
  type Reward,
  type RewardKey
} from '@shared/rewards'
import { useCapabilities } from '@/api/capabilities'
import { useRewardStore } from '@/stores/rewards'
import { usePassClips } from './use-pass-clips'
import { useCloseCalls } from './use-close-calls'
import { useHotStreak } from './use-hot-streak'
import { readPersistedRewards, type PersistedRewards } from '@/composables/study-session'
import type { CardReviewResult } from '@type/study-session'

export type StudyEarnings = {
  pass_clips: number
  close_calls: number
  hot_streaks: number
  balance: number
  settled: boolean
}

type RestoredSession = {
  cards: readonly Card[]
  results: readonly CardReviewResult[]
  rewards?: PersistedRewards
}

type StudyRewardsOptions = {
  session_id: MaybeRefOrGetter<string>
  retrievabilityOf: (card: Card) => number | undefined
}

function knownResults(
  cards: readonly Card[],
  results: readonly CardReviewResult[]
): CardReviewResult[] {
  const card_ids = cards.map(({ id }) => id)
  const known = new Set(card_ids)

  return results.filter((result) => known.has(result.card_id))
}

function restoreSources({ cards, results, rewards }: RestoredSession) {
  const saved = readPersistedRewards(rewards)
  const known = knownResults(cards, results)
  const passing = known.filter((result) => result.passed)
  const passing_ids = passing.map(({ card_id }) => card_id)

  return {
    saved,
    results: known,
    pass_card_ids: saved.pass_card_ids ?? passing_ids,
    close_call_card_ids: saved.close_call_card_ids ?? []
  }
}

export function useStudyRewards({ session_id, retrievabilityOf }: StudyRewardsOptions) {
  const rewards = useRewardStore()
  const { isLive } = useCapabilities()
  const pass_clips = usePassClips(session_id)
  const close_calls = useCloseCalls(retrievabilityOf)
  const hot_streak = useHotStreak(session_id)

  const earnings = computed<StudyEarnings | null>(() => {
    const balance = rewards.balance

    if (balance === undefined) return null

    return {
      pass_clips: pass_clips.earned.value,
      close_calls: close_calls.earned.value,
      hot_streaks: hot_streak.earned.value,
      balance,
      settled: rewards.settled
    }
  })

  function live(): boolean {
    return isLive('session_rewards', false)
  }

  function pay(reward: Reward<RewardKey>, recover: boolean, ...moment: (string | number)[]) {
    const session = toValue(session_id)
    const id = occasion('session', session, ...moment)

    rewards.award(reward, id, reward.amount, { recover })
  }

  function passed(card: Card, grade: Grade): void {
    if (grade === Rating.Again) return hot_streak.reset()
    if (pass_clips.has(card.id)) return

    const close_call_ordinal = close_calls.record(card)
    const pass_clip_count = pass_clips.record(card.id)
    const hot_streak_paid = hot_streak.extend()

    if (!live()) return

    if (pass_clip_count !== undefined) pay(passClip, false, 'passes', pass_clip_count)
    if (close_call_ordinal !== undefined) pay(closeCall, false, 'close-call', close_call_ordinal)
    if (hot_streak_paid) pay(hotStreak, false, 'hot-streak')
  }

  function recoverAwards(): void {
    for (const count of pass_clips.thresholds.value) pay(passClip, true, 'passes', count)
    for (let ordinal = 1; ordinal <= close_calls.earned.value; ordinal++) {
      pay(closeCall, true, 'close-call', ordinal)
    }
    if (hot_streak.earned.value > 0) pay(hotStreak, true, 'hot-streak')
  }

  function restore(session: RestoredSession): void {
    const sources = restoreSources(session)

    pass_clips.restore(sources.pass_card_ids)
    close_calls.restore(sources.close_call_card_ids)
    hot_streak.restore(sources.results, sources.saved)

    if (live()) recoverAwards()
  }

  function snapshot(): Required<PersistedRewards> {
    return {
      pass_card_ids: pass_clips.snapshot(),
      close_call_card_ids: close_calls.snapshot(),
      ...hot_streak.snapshot()
    }
  }

  return { earnings, passed, restore, snapshot }
}
