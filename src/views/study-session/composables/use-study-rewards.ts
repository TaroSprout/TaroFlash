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
import type { AwardEffect, StudyAwards } from '../session-rewards'
import type { PayoutEarnings } from '@/components/rewards'

type AwardMoment = [Reward<RewardKey>, ...(string | number)[]]

type StudyRewardsOptions = {
  held_awards: () => StudyAwards | null
}

export function useStudyRewards({ held_awards }: StudyRewardsOptions) {
  const rewards = useRewardStore()
  const { isLive } = useCapabilities()

  const earnings = computed<PayoutEarnings | null>(() => {
    const balance = rewards.balance

    if (balance === undefined) return null

    const awards = held_awards()

    return {
      awards: {
        [passClip.key]: awards?.pass_clips.length ?? 0,
        [closeCall.key]: awards?.close_calls ?? 0,
        [hotStreak.key]: awards?.hot_streak ? 1 : 0
      },
      balance,
      settled: rewards.settled
    }
  })

  function award(effect: AwardEffect): void {
    if (!isRewarding()) return

    const [reward, ...moment] = momentOf(effect)
    const id = occasion('session', effect.session_id, ...moment)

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
