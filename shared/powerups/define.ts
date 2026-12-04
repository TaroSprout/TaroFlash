import type { ItemDeclaration, ItemKey } from '@shared/items'

export type PowerUpPlay = 'slotted' | 'hand'

export type PassFacts = {
  is_new: boolean
  before_interval: number
}

export type PowerUp<Key extends ItemKey = ItemKey> = {
  item: ItemDeclaration<Key>
  play: PowerUpPlay
  fires: (pass: PassFacts) => boolean
  fortune: number
}

export function definePowerUp<const Key extends ItemKey>(powerUp: PowerUp<Key>): PowerUp<Key> {
  return powerUp
}

export function addFortune(fortune: number, boost: number): number {
  return Math.round((fortune + boost) * 10) / 10
}
