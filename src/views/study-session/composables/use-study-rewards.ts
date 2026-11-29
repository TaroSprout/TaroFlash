import { computed } from 'vue'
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
import { heldAwardsOf, type AwardEffect } from '../session-rewards'
import type { SessionRecord } from '../session-record'

export type StudyEarnings = {
  pass_clips: number
  close_calls: number
  hot_streaks: number
  balance: number
  settled: boolean
}

type AwardMoment = [Reward<RewardKey>, ...(string | number)[]]

type StudyRewardsOptions = {
  record: () => SessionRecord | null
}

export function useStudyRewards({ record }: StudyRewardsOptions) {
  const rewards = useRewardStore()
  const { isLive } = useCapabilities()

  const earnings = computed<StudyEarnings | null>(() => {
    const balance = rewards.balance

    if (balance === undefined) return null

    const current = record()
    const awards = current ? heldAwardsOf(current) : undefined

    return {
      pass_clips: awards?.pass_clips.length ?? 0,
      close_calls: awards?.close_calls ?? 0,
      hot_streaks: awards?.hot_streak ? 1 : 0,
      balance,
      settled: rewards.settled
    }
  })

  function award(effect: AwardEffect): void {
    const current = record()

    if (!current || !isRewarding()) return

    const [reward, ...moment] = momentOf(effect)
    const id = occasion('session', current.session_id, ...moment)

    rewards.award(reward, id, reward.amount, { recover: effect.recover })
  }

  function isRewarding(): boolean {
    return isLive('session_rewards', false)
  }

  return { earnings, award, isRewarding }
}

function momentOf(effect: AwardEffect): AwardMoment {
  if (effect.kind === 'award-pass-clip') return [passClip, 'passes', effect.count]
  if (effect.kind === 'award-close-call') return [closeCall, 'close-call', effect.ordinal]

  return [hotStreak, 'hot-streak']
}
