import type { TraitCard } from '@shared/card-traits'

export type MoonCard = TraitCard & { foil: boolean }

export type Moon<Key extends string = string> = {
  key: Key
  raise_percent: number
  matches: (card: MoonCard) => boolean
}

export function defineMoon<const Key extends string>(moon: Moon<Key>): Moon<Key> {
  return moon
}
