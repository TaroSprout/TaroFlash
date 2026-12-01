import {
  SHOP_ITEMS,
  ascendant,
  reprieve,
  type ShopItemDeclaration,
  type ShopItemKey
} from '@shared/shop'
import type { RewardAppearance } from '@/components/rewards'

type ShopItemPresentation = {
  icon: string
  appearance: RewardAppearance
}

export type ShopItem = ShopItemDeclaration<ShopItemKey> & ShopItemPresentation

const PRESENTATIONS: Record<ShopItemKey, ShopItemPresentation> = {
  [reprieve.key]: { icon: 'stopwatch', appearance: { palette: 'teal', finish: 'foil' } },
  [ascendant.key]: { icon: 'flame', appearance: { palette: 'pink', finish: 'foil' } }
}

function withPresentation(item: ShopItemDeclaration<ShopItemKey>): ShopItem {
  return { ...item, ...PRESENTATIONS[item.key] }
}

const [first, ...rest] = SHOP_ITEMS

export const SHOP_CATALOG: readonly [ShopItem, ...ShopItem[]] = [
  withPresentation(first),
  ...rest.map(withPresentation)
]
