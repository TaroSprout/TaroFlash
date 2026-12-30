import type { AwardableMoonKey } from '@shared/moons'
import type { PowerUpKey, PowerUpLevel } from '../round'

export type HeldPowerUp = Readonly<{ id: number; key: PowerUpKey; level: PowerUpLevel }>

export type Run = Readonly<{
  stage: number
  slots: number
  power_ups: readonly HeldPowerUp[]
  moons: readonly AwardableMoonKey[]
  fortune: number
  next_id: number
}>
