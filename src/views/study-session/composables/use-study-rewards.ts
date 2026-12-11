import { computed, type ComputedRef } from 'vue'
import { HAND_POWER_UPS, type HandCharges, type SlottedKey, type SpendAt } from '@shared/powerups'
import {
  sessionPlayOccasion,
  sessionScore,
  sessionScoreOccasion,
  sessionSpendOccasion
} from '@shared/rewards'
import type { RoundLoadout } from '@shared/round'
import { usePaperclipStore } from '@/stores/paperclips'
import { useInventoryStore } from '@/stores/inventory'
import { useRewardStore } from '@/stores/rewards'
import type { BankEffect, SpendEffect } from '../machine/machine-types'
import type { SessionPorts } from '../shell/session-ports'

export function useStudyRewardsPort(): SessionPorts['rewards'] {
  const rewards = useRewardStore()
  const inventory = useInventoryStore()
  let has_settled = false

  function powerUps(): RoundLoadout | null {
    const equipped = inventory.startingLoadout

    if (equipped === null && !has_settled) return null

    return { equipped: equipped ?? [], charges: ownedCharges() }
  }

  function ownedCharges(): HandCharges {
    const owned = HAND_POWER_UPS.map(({ item }) => [item.key, inventory.ownedCountOf(item.key)])

    return Object.fromEntries(owned)
  }

  function settled(): Promise<void> {
    return inventory.loadoutReady().then(() => {
      has_settled = true
    })
  }

  function award({ clips, session_id }: BankEffect): void {
    const occasion = sessionScoreOccasion(session_id)

    rewards.award(sessionScore, occasion, clips)
  }

  function spend({ key, at, session_id }: SpendEffect): void {
    const occasion = spendOccasion(session_id, at)

    inventory.spendCharges([key], occasion)
  }

  return { powerUps, settled, award, spend }
}

export function usePaperclipBalance(): ComputedRef<number | null> {
  const paperclips = usePaperclipStore()

  return computed(() => paperclips.balance ?? null)
}

export function useRoundLoadout(
  rewards: SessionPorts['rewards']
): ComputedRef<readonly SlottedKey[]> {
  return computed(() => rewards.powerUps()?.equipped ?? [])
}

function spendOccasion(session_id: string, at: SpendAt): string {
  if (at.kind === 'finish') return sessionSpendOccasion(session_id)

  return sessionPlayOccasion(session_id, at.play, at.charge)
}
