import { longHeldItem, newCardItem, reshuffleItem } from '@shared/items'
import {
  definePowerUp,
  raiseFortune,
  tradeCard,
  type HandPowerUp,
  type SlottedPowerUp
} from './define.ts'

export {
  addFortune,
  applyChange,
  definePowerUp,
  raiseFortune,
  spendFortune,
  tradeCard,
  type Amount,
  type AnswerFacts,
  type AnswerPlay,
  type HandChange,
  type HandPowerUp,
  type HistoryEntry,
  type PlayCost,
  type PowerUp,
  type PowerUpChange,
  type PowerUpPlay,
  type SlottedPowerUp
} from './define.ts'

export const POWER_UP_FORTUNE = { new_card: 0.1, long_held: 0.1, reprieve: 0.1 } as const

export const LONG_HELD_DAYS = 21

export const LOADOUT_SLOTS = 3

export const RESHUFFLE_COST = { fortune: 0.2, charges: 1 } as const

export const RESHUFFLE_OFFERS = 3

const NEW_CARD_RAISE = raiseFortune(POWER_UP_FORTUNE.new_card)

const LONG_HELD_RAISE = raiseFortune(POWER_UP_FORTUNE.long_held)

const RESHUFFLE_TRADE = tradeCard(RESHUFFLE_OFFERS)

export const newCard = definePowerUp({
  item: newCardItem,
  play: 'slotted',
  fires: ({ answer }) => answer.passed && answer.is_new,
  changes: [NEW_CARD_RAISE]
})

export const longHeld = definePowerUp({
  item: longHeldItem,
  play: 'slotted',
  fires: ({ answer }) => answer.passed && answer.before_interval >= LONG_HELD_DAYS,
  changes: [LONG_HELD_RAISE]
})

export const reshuffle = definePowerUp({
  item: reshuffleItem,
  play: 'hand',
  cost: RESHUFFLE_COST,
  change: RESHUFFLE_TRADE
})

export const SLOTTED_POWER_UPS = [newCard, longHeld] as const

export const HAND_POWER_UPS = [reshuffle] as const

export const POWER_UPS = [...SLOTTED_POWER_UPS, ...HAND_POWER_UPS] as const

export type PowerUpKey = (typeof POWER_UPS)[number]['item']['key']

export type SlottedKey = (typeof SLOTTED_POWER_UPS)[number]['item']['key']

export type HandKey = (typeof HAND_POWER_UPS)[number]['item']['key']

export type Loadout = readonly SlottedPowerUp<SlottedKey>[]

export type HandCharges = Partial<Record<HandKey, number>>

function isKeyOf<Key extends string>(
  powerUps: readonly { item: { key: Key } }[],
  value: unknown
): value is Key {
  return powerUps.some(({ item }) => item.key === value)
}

export function isPowerUpKey(value: unknown): value is PowerUpKey {
  return isKeyOf(POWER_UPS, value)
}

export function isSlottedKey(value: unknown): value is SlottedKey {
  return isKeyOf(SLOTTED_POWER_UPS, value)
}

export function isHandKey(value: unknown): value is HandKey {
  return isKeyOf(HAND_POWER_UPS, value)
}

export const POWER_UP_BY_KEY: Readonly<Record<SlottedKey, SlottedPowerUp<SlottedKey>>> = {
  [newCard.item.key]: newCard,
  [longHeld.item.key]: longHeld
}

export function loadoutOf(keys: readonly SlottedKey[]): Loadout {
  return keys.map((key) => POWER_UP_BY_KEY[key])
}

export const HAND_POWER_UP_BY_KEY: Readonly<Record<HandKey, HandPowerUp<HandKey>>> = {
  [reshuffle.item.key]: reshuffle
}
