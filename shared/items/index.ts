import { defineItem } from './define.ts'

export { defineItem, type ItemDeclaration } from './define.ts'

export const reprieve = defineItem({ key: 'reprieve', max: 99 })

export const ascendant = defineItem({ key: 'ascendant', max: 99 })

export const ITEMS = [reprieve, ascendant] as const

export type ItemKey = (typeof ITEMS)[number]['key']
