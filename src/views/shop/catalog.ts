import { ITEMS, ascendant, reprieve, type ItemDeclaration, type ItemKey } from '@shared/items'
import type { RewardAppearance } from '@/components/rewards'

type ShopItemPresentation = {
  icon: string
  appearance: RewardAppearance
}

export type ShopItem = ItemDeclaration<ItemKey> & ShopItemPresentation

const PRESENTATIONS: Record<ItemKey, ShopItemPresentation> = {
  [reprieve.key]: { icon: 'stopwatch', appearance: { palette: 'teal', finish: 'foil' } },
  [ascendant.key]: { icon: 'flame', appearance: { palette: 'pink', finish: 'foil' } }
}

function withPresentation(item: ItemDeclaration<ItemKey>): ShopItem {
  return { ...item, ...PRESENTATIONS[item.key] }
}

const [first, ...rest] = ITEMS

export const SHOP_CATALOG: readonly [ShopItem, ...ShopItem[]] = [
  withPresentation(first),
  ...rest.map(withPresentation)
]
