import type { HandPowerUp, SlottedPowerUp } from './define.ts'
import { hotHand } from './hot-hand.ts'
import { STEADY_HAND_FORTUNE, steadyHand } from './steady-hand.ts'
import { BEGINNERS_LUCK_FORTUNE, beginnersLuck } from './beginners-luck.ts'
import { drawAgain } from './draw-again.ts'
import { REDEMPTION_FORTUNE, redemption } from './redemption.ts'

export {
  addFortune,
  applyChange,
  definePowerUp,
  LOADOUT_SLOTS,
  raiseFortune,
  tradeCard,
  type Amount,
  type AnswerFacts,
  type AnswerPlay,
  type Firing,
  type HandChange,
  type HandPowerUp,
  type HistoryEntry,
  type PayoutFiring,
  type PlayCost,
  type PowerUp,
  type PowerUpChange,
  type PowerUpPlay,
  type ScoredAnswerFacts,
  type SlottedPowerUp,
  SPENT_IF_FIRED
} from './define.ts'

export {
  answer,
  canPlay,
  chargesLeft,
  finish,
  pendingOf,
  play,
  startPowerUps,
  type AnswerOutcome,
  type PlayAct,
  type PlayOutcome,
  type PowerUpState,
  type Spend,
  type SpendAt
} from './engine.ts'

export {
  HAND_CHANGES,
  type HandChangeRule,
  type PendingChoice,
  type PlayContext
} from './changes.ts'

export { hotHand, hotHandThreshold } from './hot-hand.ts'

export { STEADY_HAND_DAYS, steadyHand } from './steady-hand.ts'

export { beginnersLuck } from './beginners-luck.ts'

export { REDEMPTION_FORTUNE, redemption } from './redemption.ts'

export { DRAW_AGAIN_COST, DRAW_AGAIN_OFFERS, drawAgain } from './draw-again.ts'

export const POWER_UP_FORTUNE = {
  beginners_luck: BEGINNERS_LUCK_FORTUNE,
  steady_hand: STEADY_HAND_FORTUNE,
  redemption: REDEMPTION_FORTUNE
} as const

export const SLOTTED_POWER_UPS = [beginnersLuck, steadyHand, hotHand, redemption] as const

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
  [drawAgain.item.key]: drawAgain
}

export function loadoutOf(keys: readonly SlottedKey[]): Loadout {
  return keys.map((key) => POWER_UP_BY_KEY[key])
}

export const HAND_POWER_UP_BY_KEY: Readonly<Record<HandKey, HandPowerUp<HandKey>>> = {
  [drawAgain.item.key]: drawAgain
}
