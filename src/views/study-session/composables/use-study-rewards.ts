import { computed, type ComputedRef } from 'vue'
import { occasion, sessionScore } from '@shared/rewards'
import { useCapabilities } from '@/api/capabilities'
import { usePaperclipStore } from '@/stores/paperclips'
import { useRewardStore } from '@/stores/rewards'
import { bankedClips, type SessionScore } from '../session-score'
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
    const id = occasion('session', effect.session_id, 'score')

    rewards.award(sessionScore, id, effect.clips, { recover: effect.recover })
  }

  return { enabled, award }
}

export function useSessionEarnings(
  score: () => SessionScore | null,
  rewarding: () => boolean
): ComputedRef<PayoutEarnings | null> {
  const rewards = useRewardStore()
  const paperclips = usePaperclipStore()

  return computed(() => {
    const balance = paperclips.balance

    if (!rewarding() || balance === undefined) return null

    const banked = score()

    return {
      awards: { [sessionScore.key]: banked ? bankedClips(banked) : 0 },
      balance,
      settled: rewards.settled
    }
  })
}
