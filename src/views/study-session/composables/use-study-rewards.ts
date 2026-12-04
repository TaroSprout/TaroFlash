import { computed, type ComputedRef } from 'vue'
import type { PowerUpKey } from '@shared/powerups'
import { sessionScore, sessionScoreOccasion, sessionSpendOccasion } from '@shared/rewards'
import { useCapabilities } from '@/api/capabilities'
import { usePaperclipStore } from '@/stores/paperclips'
import { useInventoryStore } from '@/stores/inventory'
import { useRewardStore } from '@/stores/rewards'
import type { BankEffect, SpendEffect } from '../session-types'
import type { PayoutEarnings } from '@/components/rewards'
import type { SessionPorts } from '../session-ports'

export function useStudyRewardsPort(): SessionPorts['rewards'] {
  const rewards = useRewardStore()
  const inventory = useInventoryStore()
  const { isLive } = useCapabilities()

  function enabled(): boolean {
    return isLive('session_rewards', false)
  }

  function loadout(): readonly PowerUpKey[] | null {
    return inventory.startingLoadout
  }

  function loadoutSettled(): Promise<void> {
    return inventory.loadoutReady()
  }

  function award(effect: BankEffect): void {
    const id = sessionScoreOccasion(effect.session_id)

    rewards.award(sessionScore, id, effect.clips, { recover: effect.recover })
  }

  function spend(effect: SpendEffect): void {
    const id = sessionSpendOccasion(effect.session_id)

    inventory.spendCharges(effect.keys, id, { recover: effect.recover })
  }

  return { enabled, loadout, loadoutSettled, award, spend }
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
