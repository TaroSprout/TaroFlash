import type { AwardableMoonKey } from '@shared/moons'
import type { PowerUpKey, PowerUpLevel } from '../round'
import type { AnimalKey } from './animals'

export type HeldPowerUp = Readonly<{ id: number; key: PowerUpKey; level: PowerUpLevel }>

export type RoundCard = Readonly<{ kind: 'animal'; animal: AnimalKey }>

export type Run = Readonly<{
  stage: number
  slots: number
  power_ups: readonly HeldPowerUp[]
  moons: readonly AwardableMoonKey[]
  fortune: number
  next_id: number
  dealt: readonly RoundCard[]
  animals_left: readonly AnimalKey[]
}>
