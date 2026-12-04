import { computed, type ComputedRef } from 'vue'
import type { PowerUpKey } from '@shared/powerups'
import { sessionScore, sessionScoreOccasion, sessionSpendOccasion } from '@shared/rewards'
import { useCapabilities } from '@/api/capabilities'
import { usePaperclipStore } from '@/stores/paperclips'
import { useInventoryStore } from '@/stores/inventory'
import { useRewardStore } from '@/stores/rewards'
import type { AwardEffect, BankEffect, SpendEffect } from '../session-types'
import type { PayoutEarnings } from '@/components/rewards'
import type { SessionPorts } from '../session-ports'

type SessionWrite<Effect> = (effect: Effect, occasion: string) => void

function perSession<Effect extends AwardEffect>(
  occasionOf: (session_id: string) => string,
  write: SessionWrite<Effect>
): (effect: Effect) => void {
  return (effect) => {
    const occasion = occasionOf(effect.session_id)

    write(effect, occasion)
  }
}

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

  const award = perSession(sessionScoreOccasion, (effect: BankEffect, occasion) => {
    rewards.award(sessionScore, occasion, effect.clips)
  })

  const spend = perSession(sessionSpendOccasion, (effect: SpendEffect, occasion) => {
    inventory.spendCharges(effect.keys, occasion)
  })

  return { enabled, loadout, loadoutSettled, award, spend }
}

export function useSessionEarnings(
  clips: () => number | null,
  rewarding: () => boolean
): ComputedRef<PayoutEarnings | null> {
  const paperclips = usePaperclipStore()

  return computed(() => {
    const balance = paperclips.balance

    if (!rewarding() || balance === undefined) return null

    return {
      awards: { [sessionScore.key]: clips() ?? 0 },
      balance
    }
  })
}
