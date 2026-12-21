import type { HandPowerUp, SlottedPowerUp } from './define.ts'
import { HOT_HAND_FORTUNE, hotHand } from './hot-hand.ts'
import { STEADY_HAND_FORTUNE, steadyHand } from './steady-hand.ts'
import { BEGINNERS_LUCK_FORTUNE, beginnersLuck } from './beginners-luck.ts'
import { drawAgain } from './draw-again.ts'
import { REDEMPTION_FORTUNE, redemption } from './redemption.ts'
import { GRIT_FORTUNE_PER_STACK, grit } from './grit.ts'
import { longShot } from './long-shot.ts'
import { consolation } from './consolation.ts'

export const POWER_UP_FORTUNE = {
  beginners_luck: BEGINNERS_LUCK_FORTUNE,
  steady_hand: STEADY_HAND_FORTUNE,
  hot_hand: HOT_HAND_FORTUNE,
  redemption: REDEMPTION_FORTUNE,
  grit: GRIT_FORTUNE_PER_STACK
} as const

export const SLOTTED_POWER_UPS = [
  beginnersLuck,
  steadyHand,
  hotHand,
  redemption,
  grit,
  longShot,
  consolation
] as const

export const HAND_POWER_UPS = [drawAgain] as const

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

export const POWER_UP_BY_KEY: Readonly<
  Record<SlottedKey, SlottedPowerUp<SlottedKey>> & Record<HandKey, HandPowerUp<HandKey>>
> = {
  [beginnersLuck.item.key]: beginnersLuck,
  [steadyHand.item.key]: steadyHand,
  [hotHand.item.key]: hotHand,
  [redemption.item.key]: redemption,
  [grit.item.key]: grit,
  [longShot.item.key]: longShot,
  [consolation.item.key]: consolation,
  [drawAgain.item.key]: drawAgain
}

export function loadoutOf(keys: readonly SlottedKey[]): Loadout {
  return keys.map((key) => POWER_UP_BY_KEY[key])
}
