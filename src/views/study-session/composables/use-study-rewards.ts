import { computed, type ComputedRef } from 'vue'
import { HAND_POWER_UPS, type HandCharges, type SlottedKey } from '@shared/powerups'
import {
  sessionPlayOccasion,
  sessionScore,
  sessionScoreOccasion,
  sessionSpendOccasion
} from '@shared/rewards'
import { usePaperclipStore } from '@/stores/paperclips'
import { useInventoryStore } from '@/stores/inventory'
import { useRewardStore } from '@/stores/rewards'
import type { AwardEffect, BankEffect, PlayEffect, SpendEffect } from '../session-types'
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

  function loadout(): readonly SlottedKey[] | null {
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

  function charges(): HandCharges {
    const owned = HAND_POWER_UPS.map(({ item }) => [item.key, inventory.ownedCountOf(item.key)])

    return Object.fromEntries(owned)
  }

  function play({ key, play, session_id }: PlayEffect): void {
    const occasion = sessionPlayOccasion(session_id, play, 0)

    inventory.spendCharges([key], occasion)
  }

  return { loadout, loadoutSettled, award, spend, charges, play }
}

export function usePaperclipBalance(): ComputedRef<number | null> {
  const paperclips = usePaperclipStore()

  return computed(() => paperclips.balance ?? null)
}

export function useRoundLoadout(
  rewards: SessionPorts['rewards']
): ComputedRef<readonly SlottedKey[]> {
  return computed(() => rewards.loadout() ?? [])
}
