import { isHard, isLearning, isMature, isOverdue, type TraitCard } from '@shared/card-traits'

export type PowerUpLevel = 1 | 2 | 3

type PowerUp = Readonly<{
  fires: (card: TraitCard) => boolean
  raise_percent: Readonly<Record<PowerUpLevel, number>>
}>

const ORDINARY_RAISE = { 1: 50, 2: 100, 3: 150 } as const

export const POWER_UPS = {
  the_fool: { fires: isLearning, raise_percent: ORDINARY_RAISE },
  old_willow: { fires: isMature, raise_percent: ORDINARY_RAISE },
  lotus: { fires: isOverdue, raise_percent: ORDINARY_RAISE },
  the_ram: { fires: isHard, raise_percent: ORDINARY_RAISE }
} as const satisfies Record<string, PowerUp>

export type PowerUpKey = keyof typeof POWER_UPS
