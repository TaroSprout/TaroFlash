import { defineItem } from './define.ts'

export { defineItem, type ItemDeclaration } from './define.ts'

export const redemptionItem = defineItem({ key: 'redemption', max: 10 })

export const hotHandItem = defineItem({ key: 'hot_hand', max: 10 })

export const beginnersLuckItem = defineItem({ key: 'beginners_luck', max: 10 })

export const steadyHandItem = defineItem({ key: 'steady_hand', max: 10 })

export const drawAgainItem = defineItem({ key: 'draw_again', max: 10 })

export const gritItem = defineItem({ key: 'grit', max: 10 })

export const longShotItem = defineItem({ key: 'long_shot', max: 10 })

export const consolationItem = defineItem({ key: 'consolation', max: 10 })

export const ITEMS = [
  redemptionItem,
  hotHandItem,
  beginnersLuckItem,
  steadyHandItem,
  drawAgainItem,
  gritItem,
  longShotItem,
  consolationItem
] as const

export type ItemKey = (typeof ITEMS)[number]['key']
