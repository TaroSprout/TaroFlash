import type { ItemDeclaration, ItemKey } from '@shared/items'

export type PowerUpPlay = 'slotted' | 'hand'

export type AnswerFacts = {
  passed: boolean
  is_new: boolean
  before_interval: number
}

export type PowerUpChange = { kind: 'raise-fortune'; by: number }

export type HandChange = { kind: 'trade-card'; offers: number }

export type PlayCost = {
  fortune: number
  charges: number
}

export type SlottedPowerUp<Key extends ItemKey = ItemKey> = {
  item: ItemDeclaration<Key>
  play: 'slotted'
  fires: (answer: AnswerFacts) => boolean
  changes: readonly PowerUpChange[]
}

export type HandPowerUp<Key extends ItemKey = ItemKey> = {
  item: ItemDeclaration<Key>
  play: 'hand'
  cost: PlayCost
  change: HandChange
}

export type PowerUp<Key extends ItemKey = ItemKey> = SlottedPowerUp<Key> | HandPowerUp<Key>

export function definePowerUp<const P extends PowerUp>(powerUp: P): P {
  return powerUp
}

const FORTUNE_FLOOR = 1

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export function addFortune(fortune: number, boost: number): number {
  return round1(fortune + boost)
}

export function raiseFortune(by: number): PowerUpChange {
  return { kind: 'raise-fortune', by }
}

export function tradeCard(offers: number): HandChange {
  return { kind: 'trade-card', offers }
}

export function applyChange(fortune: number, change: PowerUpChange): number {
  switch (change.kind) {
    case 'raise-fortune':
      return addFortune(fortune, change.by)
  }
}

export function spendFortune(fortune: number, cost: number): number | null {
  if (round1(fortune) < round1(cost + FORTUNE_FLOOR)) return null

  return round1(fortune - cost)
}
