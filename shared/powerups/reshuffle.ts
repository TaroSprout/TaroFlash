import { reshuffleItem } from '@shared/items'
import { definePowerUp, tradeCard } from './define.ts'

export const RESHUFFLE_COST = { fortune: 0.2, charges: 1 } as const

export const RESHUFFLE_OFFERS = 3

const RESHUFFLE_TRADE = tradeCard(RESHUFFLE_OFFERS)

export const reshuffle = definePowerUp({
  item: reshuffleItem,
  play: 'hand',
  cost: RESHUFFLE_COST,
  change: RESHUFFLE_TRADE
})
