import { computed } from 'vue'
import { cardPassed, occasion, sessionCompletionBonus } from '@shared/rewards'
import { useCapabilities } from '@/api/capabilities'
import { useRewardStore } from '@/stores/rewards'
import { PASSES_PER_CLIP } from '../session-rewards'
import { bonusLevelOf, passesOf } from '../session-progress'
import type { SessionEffect, SessionRecord } from '../session-record'

export type StudyEarnings = {
  base: number
  bonus: number
  balance: number
  settled: boolean
}

export type AwardEffect = Extract<SessionEffect, { kind: 'award-clip' | 'award-bonus' }>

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
    const base = current ? Math.floor(passesOf(current).length / PASSES_PER_CLIP) : 0
    const bonus = current?.phase === 'summary' ? bonusLevelOf(current) : 0

    return { base, bonus, balance, settled: rewards.settled }
  })

  function award(effect: AwardEffect): void {
    const current = record()

    if (!current || !isLive('session_rewards', false)) return

    if (effect.kind === 'award-clip') {
      const id = occasion('session', current.session_id, 'passes', effect.count)

      rewards.award(cardPassed, id, cardPassed.amount, { recover: effect.recover })
      return
    }

    const id = occasion('session', current.session_id)

    rewards.award(sessionCompletionBonus, id, effect.level, { recover: effect.recover })
  }

  return { earnings, award }
}
