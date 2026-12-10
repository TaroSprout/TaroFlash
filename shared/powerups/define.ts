import type { ItemDeclaration, ItemKey } from '@shared/items'
import { passPoints } from '@shared/rewards'
import type { HandKey, SlottedKey } from './registry.ts'

export type PowerUpPlay = 'slotted' | 'hand'

export type AnswerFacts = {
  passed: boolean
  is_new: boolean
  before_interval: number
  target_retention: number
  foil: boolean
  overdue: boolean
  lapsed: boolean
  hard: boolean
}

export type ScoredAnswerFacts = AnswerFacts & {
  card_id: number
  weight: number
  difficulty_factor: number
}

export type HistoryEntry =
  | { kind: 'answer'; answer: ScoredAnswerFacts }
  | { kind: 'hand-play'; key: HandKey; card_id: number; picked: number }

export type Firing = { card_id: number; key: SlottedKey }

export type Raise = { fortune: number; points: number }

export type PayoutFiring = Raise & { key: SlottedKey }

export type AnswerPlay = {
  answer: AnswerFacts
  history: readonly HistoryEntry[]
}

export type ScoredAnswerPlay = AnswerPlay & { answer: ScoredAnswerFacts }

export type Amount = number | ((play: AnswerPlay) => number)

export type PowerUpChange =
  | { kind: 'raise-fortune'; by: Amount }
  | { kind: 'add-points'; share: Amount }

export type HandChange = { kind: 'trade-card'; offers: number }

export type PlayCost<Spent extends 'on-play' | 'on-finish' = 'on-play' | 'on-finish'> = {
  charges: number
  spent: Spent
}

export type SlottedPowerUp<Key extends ItemKey = ItemKey> = {
  item: ItemDeclaration<Key>
  play: 'slotted'
  cost: PlayCost<'on-finish'>
  fires: (play: AnswerPlay) => boolean
  changes: readonly PowerUpChange[]
}

export type HandPowerUp<Key extends ItemKey = ItemKey> = {
  item: ItemDeclaration<Key>
  play: 'hand'
  cost: PlayCost<'on-play'>
  change: HandChange
}

export type PowerUp<Key extends ItemKey = ItemKey> = SlottedPowerUp<Key> | HandPowerUp<Key>

export function definePowerUp<const P extends PowerUp>(powerUp: P): P {
  return powerUp
}

export const LOADOUT_SLOTS = 3

export const SPENT_IF_FIRED = { charges: 1, spent: 'on-finish' } as const

export const NO_RAISE: Raise = { fortune: 0, points: 0 }

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export function addFortune(fortune: number, boost: number): number {
  return round1(fortune + boost)
}

export function raiseFortune(by: Amount): PowerUpChange {
  return { kind: 'raise-fortune', by }
}

export function addPoints(share: Amount): PowerUpChange {
  return { kind: 'add-points', share }
}

export function tradeCard(offers: number): HandChange {
  return { kind: 'trade-card', offers }
}

export function applyChange(raised: Raise, change: PowerUpChange, play: ScoredAnswerPlay): Raise {
  switch (change.kind) {
    case 'raise-fortune':
      return { ...raised, fortune: raisedFortune(raised.fortune, change.by, play) }
    case 'add-points':
      return { ...raised, points: raised.points + pointsShare(change.share, play) }
  }
}

function raisedFortune(fortune: number, by: Amount, play: AnswerPlay): number {
  const boost = amountOf(by, play)

  return addFortune(fortune, boost)
}

function pointsShare(share: Amount, play: ScoredAnswerPlay): number {
  const fraction = amountOf(share, play)
  const base = passPoints(play.answer)

  return fraction * base
}

function amountOf(amount: Amount, play: AnswerPlay): number {
  return typeof amount === 'function' ? amount(play) : amount
}
