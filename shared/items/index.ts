import { defineItem } from './define.ts'

export { defineItem, type ItemDeclaration } from './define.ts'

export const reprieve = defineItem({ key: 'reprieve', cost: 20, max: 99 })

export const ascendant = defineItem({ key: 'ascendant', cost: 15, max: 99 })

export const ITEMS = [reprieve, ascendant] as const

export type ItemKey = (typeof ITEMS)[number]['key']
