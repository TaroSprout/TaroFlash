import type { RewardAppearance } from '@/components/rewards'

export type ShopItemId = 'reprieve' | 'ascendant'

export type ShopItem = {
  id: ShopItemId
  icon: string
  cost: number
  appearance: RewardAppearance
}

export const SHOP_ITEMS: readonly [ShopItem, ...ShopItem[]] = [
  { id: 'reprieve', icon: 'stopwatch', cost: 20, appearance: { palette: 'teal', finish: 'foil' } },
  { id: 'ascendant', icon: 'flame', cost: 15, appearance: { palette: 'pink', finish: 'foil' } }
]
