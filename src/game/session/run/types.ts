import type { AwardableMoonKey } from '@shared/moons'
import type { Session, SessionEffect, SessionInput } from '../machine'
import type { Deal, PowerUpKey, PowerUpLevel } from '../round'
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

export type RoundDeal = Readonly<Pick<Deal, 'cards' | 'now'>>

export type LiveRun = Readonly<{ run: Run; session: Session; next_run: Run | null }>

export type DealInput = Readonly<RoundDeal & { type: 'deal' }>

export type RunInput = SessionInput | DealInput

export type RunStep = Readonly<{ live: LiveRun; effects: readonly SessionEffect[] }>
