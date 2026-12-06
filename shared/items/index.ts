import { defineItem } from './define.ts'

export { defineItem, type ItemDeclaration } from './define.ts'

export const redemptionItem = defineItem({ key: 'redemption', max: 99 })

export const hotHandItem = defineItem({ key: 'hot_hand', max: 99 })

export const newCardItem = defineItem({ key: 'new_card', max: 10 })

export const longHeldItem = defineItem({ key: 'long_held', max: 10 })

export const reshuffleItem = defineItem({ key: 'reshuffle', max: 10 })

export const ITEMS = [
  redemptionItem,
  hotHandItem,
  newCardItem,
  longHeldItem,
  reshuffleItem
] as const

export type ItemKey = (typeof ITEMS)[number]['key']
