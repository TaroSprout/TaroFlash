import type { TraitCard } from '@shared/card-traits'
import type { AwardableMoonKey } from '@shared/moons'
import type { PowerUpKey, PowerUpLevel } from './power-ups'

export type DealtCard = Readonly<
  TraitCard & { card_id: string; recall: number; risk: number; hardness: number }
>

export type Answer = { card_id: string; passed: boolean }

export type RoundEvent = Readonly<Answer & { kind: 'answer' }>

export type SlottedPowerUp = Readonly<{ id: number; key: PowerUpKey; level: PowerUpLevel }>

export type Loadout = readonly SlottedPowerUp[]

export type Firing = Readonly<{ slot: number; percent: number }>

export type Deal = {
  cards: readonly Card[]
  stage: number
  moons: readonly AwardableMoonKey[]
  now: Date
}

export type Round = Readonly<{
  cards: readonly DealtCard[]
  moons: readonly AwardableMoonKey[]
  loadout: Loadout
  target: number
  history: readonly RoundEvent[]
}>

export type RoundStanding = { score: number; target: number; reached: boolean }
