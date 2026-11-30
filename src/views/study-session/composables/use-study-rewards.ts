import { computed, type ComputedRef } from 'vue'
import {
  closeCall,
  hotStreak,
  occasion,
  passClip,
  type Reward,
  type RewardKey
} from '@shared/rewards'
import { useCapabilities } from '@/api/capabilities'
import { usePaperclipStore } from '@/stores/paperclips'
import { useRewardStore } from '@/stores/rewards'
import type { StudyAwards } from '../session-record-types'
import type { AwardEffect } from '../session-types'
import type { PayoutEarnings } from '@/components/rewards'
import type { SessionPorts } from '../session-ports'

type AwardMoment = [Reward<RewardKey>, ...(string | number)[]]

export function useStudyRewardsPort(): SessionPorts['rewards'] {
  const rewards = useRewardStore()
  const { isLive } = useCapabilities()

  function enabled(): boolean {
    return isLive('session_rewards', false)
  }

  function award(effect: AwardEffect): void {
    const [reward, ...moment] = momentOf(effect)
    const id = occasion('session', effect.session_id, ...moment)

    rewards.award(reward, id, reward.amount, { recover: effect.recover })
  }

  return { enabled, award }
}

export function useSessionEarnings(
  held_awards: () => StudyAwards | null,
  rewarding: () => boolean
): ComputedRef<PayoutEarnings | null> {
  const rewards = useRewardStore()
  const paperclips = usePaperclipStore()

  return computed(() => {
    const balance = paperclips.balance

    if (!rewarding() || balance === undefined) return null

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
}

function momentOf(effect: AwardEffect): AwardMoment {
  if (effect.kind === 'award-pass-clip') return [passClip, 'passes', effect.count]
  if (effect.kind === 'award-close-call') return [closeCall, 'close-call', effect.ordinal]

  return [hotStreak, 'hot-streak']
}
