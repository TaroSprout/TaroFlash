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

import type { HandPowerUp } from './define.ts'
import { drawAgain } from './draw-again.ts'
import type { HandKey } from './registry.ts'

export { DRAW_AGAIN_COST, DRAW_AGAIN_OFFERS, drawAgain } from './draw-again.ts'

export {
  HAND_POWER_UPS,
  isHandKey,
  isPowerUpKey,
  isSlottedKey,
  loadoutOf,
  POWER_UP_BY_KEY,
  POWER_UP_FORTUNE,
  POWER_UPS,
  SLOTTED_POWER_UPS,
  type HandCharges,
  type HandKey,
  type Loadout,
  type PowerUpKey,
  type SlottedKey
} from './registry.ts'

export const HAND_POWER_UP_BY_KEY: Readonly<Record<HandKey, HandPowerUp<HandKey>>> = {
  [drawAgain.item.key]: drawAgain
}
