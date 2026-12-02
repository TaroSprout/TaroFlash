import type { ItemDeclaration } from '@shared/items'

export type ShopListing<Key extends string = string> = {
  item: ItemDeclaration<Key>
  cost: number
}

export function defineListing<const Key extends string>(
  listing: ShopListing<Key>
): ShopListing<Key> {
  return listing
}
