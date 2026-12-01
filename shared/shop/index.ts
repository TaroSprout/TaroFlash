import { defineShopItem } from './define.ts'

export { defineShopItem, type ShopItemDeclaration } from './define.ts'

export const reprieve = defineShopItem({ key: 'reprieve', cost: 20, max: 99 })

export const ascendant = defineShopItem({ key: 'ascendant', cost: 15, max: 99 })

export const SHOP_ITEMS = [reprieve, ascendant] as const

export type ShopItemKey = (typeof SHOP_ITEMS)[number]['key']
