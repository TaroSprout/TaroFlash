import { ascendant, reprieve, type ItemDeclaration, type ItemKey } from '@shared/items'
import { SHOP_LISTINGS, type ShopListing } from '@shared/shop'
import type { RewardAppearance } from '@/components/rewards'

type ShopItemPresentation = {
  icon: string
  appearance: RewardAppearance
}

export type ShopItem = ItemDeclaration<ItemKey> & ShopItemPresentation & { cost: number }

const PRESENTATIONS: Record<ItemKey, ShopItemPresentation> = {
  [reprieve.key]: { icon: 'stopwatch', appearance: { palette: 'teal', finish: 'foil' } },
  [ascendant.key]: { icon: 'flame', appearance: { palette: 'pink', finish: 'foil' } }
}

function toShopItem({ item, cost }: ShopListing<ItemKey>): ShopItem {
  return { ...item, ...PRESENTATIONS[item.key], cost }
}

const [first, ...rest] = SHOP_LISTINGS

export const SHOP_CATALOG: readonly [ShopItem, ...ShopItem[]] = [
  toShopItem(first),
  ...rest.map(toShopItem)
]
