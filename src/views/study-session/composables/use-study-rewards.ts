import { computed, type ComputedRef } from 'vue'
import { HAND_POWER_UPS, type HandCharges, type SlottedKey, type SpendAt } from '@shared/powerups'
import {
  cleanSweep,
  cleanSweepOccasion,
  lastCard,
  lastCardOccasion,
  lootOccasion,
  roundCleared,
  roundClearedOccasion,
  scoreLadder,
  scoreLadderOccasion,
  sessionPlayOccasion,
  sessionSpendOccasion,
  synergy,
  synergyOccasion,
  type Reward,
  type StudyBonus
} from '@shared/rewards'
import type { RoundLoadout } from '@/composables/study-session'
import { useInventoryStore } from '@/stores/inventory'
import { useRewardStore } from '@/stores/rewards'
import type { BankEffect, GrantEffect, SpendEffect } from '../machine/machine-types'
import type { SessionPorts } from '../shell/session-ports'

type BonusKey = StudyBonus['key']

type BonusPayout = {
  reward: Reward<BonusKey>
  occasion: (session_id: string) => string
}

const BONUS_PAYOUTS: Record<BonusKey, BonusPayout> = {
  [scoreLadder.key]: { reward: scoreLadder, occasion: scoreLadderOccasion },
  [roundCleared.key]: { reward: roundCleared, occasion: roundClearedOccasion },
  [cleanSweep.key]: { reward: cleanSweep, occasion: cleanSweepOccasion },
  [lastCard.key]: { reward: lastCard, occasion: lastCardOccasion },
  [synergy.key]: { reward: synergy, occasion: synergyOccasion }
}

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

  function award({ key, clips, session_id }: BankEffect): void {
    const { reward, occasion } = BONUS_PAYOUTS[key]
    const awarded_at = occasion(session_id)

    rewards.award(reward, awarded_at, clips)
  }

  function spend({ key, at, session_id }: SpendEffect): void {
    const occasion = spendOccasion(session_id, at)

    inventory.spendCharges([key], occasion)
  }

  function grant({ key, index, session_id }: GrantEffect): void {
    const occasion = lootOccasion(session_id, index)

    inventory.grantItem(key, occasion)
  }

  return { powerUps, settled, award, spend, grant }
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
