export type ShopItemDeclaration<Key extends string = string> = {
  key: Key
  cost: number
}

export function defineShopItem<const Key extends string>(
  item: ShopItemDeclaration<Key>
): ShopItemDeclaration<Key> {
  return item
}
