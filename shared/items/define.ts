export type ItemDeclaration<Key extends string = string> = {
  key: Key
  cost: number
  max: number
}

export function defineItem<const Key extends string>(
  item: ItemDeclaration<Key>
): ItemDeclaration<Key> {
  return item
}
