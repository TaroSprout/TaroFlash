import { computed, type ComputedRef } from 'vue'
import { sessionScore, sessionScoreOccasion } from '@shared/rewards'
import { useCapabilities } from '@/api/capabilities'
import { usePaperclipStore } from '@/stores/paperclips'
import { useRewardStore } from '@/stores/rewards'
import type { AwardEffect } from '../session-types'
import type { PayoutEarnings } from '@/components/rewards'
import type { SessionPorts } from '../session-ports'

export function useStudyRewardsPort(): SessionPorts['rewards'] {
  const rewards = useRewardStore()
  const { isLive } = useCapabilities()

  function enabled(): boolean {
    return isLive('session_rewards', false)
  }

  function award(effect: AwardEffect): void {
    const id = sessionScoreOccasion(effect.session_id)

    rewards.award(sessionScore, id, effect.clips, { recover: effect.recover })
  }

  return { enabled, award }
}

export function useSessionEarnings(
  clips: () => number | null,
  rewarding: () => boolean
): ComputedRef<PayoutEarnings | null> {
  const rewards = useRewardStore()
  const paperclips = usePaperclipStore()

  return computed(() => {
    const balance = paperclips.balance

    if (!rewarding() || balance === undefined) return null

    return {
      awards: { [sessionScore.key]: clips() ?? 0 },
      balance,
      settled: rewards.settled
    }
  })
}
