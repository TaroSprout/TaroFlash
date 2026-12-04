import { defineItem } from './define.ts'

export { defineItem, type ItemDeclaration } from './define.ts'

export const reprieve = defineItem({ key: 'reprieve', max: 99 })

export const ascendant = defineItem({ key: 'ascendant', max: 99 })

export const newCardItem = defineItem({ key: 'new_card', max: 10 })

export const longHeldItem = defineItem({ key: 'long_held', max: 10 })

export const reshuffleItem = defineItem({ key: 'reshuffle', max: 10 })

export const ITEMS = [reprieve, ascendant, newCardItem, longHeldItem, reshuffleItem] as const

export type ItemKey = (typeof ITEMS)[number]['key']
