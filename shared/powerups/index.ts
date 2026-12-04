import { definePowerUp, type PowerUp } from './define.ts'

export {
  addFortune,
  definePowerUp,
  type PassFacts,
  type PowerUp,
  type PowerUpPlay
} from './define.ts'

export const POWER_UP_FORTUNE = { new_card: 0.1, long_held: 0.1 } as const

export const LONG_HELD_DAYS = 21

export const LOADOUT_SLOTS = 3

export const STARTER_CHARGES = 1

export const newCard = definePowerUp({
  key: 'new_card',
  play: 'slotted',
  fires: ({ is_new }) => is_new,
  fortune: POWER_UP_FORTUNE.new_card
})

export const longHeld = definePowerUp({
  key: 'long_held',
  play: 'slotted',
  fires: ({ before_interval }) => before_interval >= LONG_HELD_DAYS,
  fortune: POWER_UP_FORTUNE.long_held
})

export const POWER_UPS = [newCard, longHeld] as const

export type PowerUpKey = (typeof POWER_UPS)[number]['key']

export type Loadout = readonly PowerUp<PowerUpKey>[]

export function isPowerUpKey(value: unknown): value is PowerUpKey {
  return POWER_UPS.some(({ key }) => key === value)
}

export const POWER_UP_BY_KEY: Readonly<Record<PowerUpKey, PowerUp<PowerUpKey>>> = {
  [newCard.key]: newCard,
  [longHeld.key]: longHeld
}

export function loadoutOf(keys: readonly PowerUpKey[]): Loadout {
  return keys.map((key) => POWER_UP_BY_KEY[key])
}
