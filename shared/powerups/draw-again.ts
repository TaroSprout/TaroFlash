import { drawAgainItem } from '@shared/items'
import { definePowerUp, tradeCard } from './define.ts'

export const DRAW_AGAIN_COST = { fortune: 0.2, charges: 1 } as const

export const DRAW_AGAIN_OFFERS = 3

const DRAW_AGAIN_TRADE = tradeCard(DRAW_AGAIN_OFFERS)

export const drawAgain = definePowerUp({
  item: drawAgainItem,
  play: 'hand',
  cost: DRAW_AGAIN_COST,
  change: DRAW_AGAIN_TRADE
})
