import { traitsOf } from '@shared/card-traits'
import {
  canPlay,
  chargesLeft,
  pendingOf,
  type HandCharges,
  type HandKey,
  type PendingChoice,
  type PlayContext,
  type SlottedKey
} from '@shared/powerups'
import { standingAt } from './round-target'
import type { CardTraits, RoundStanding, RoundState } from './round-types'

const NO_KEYS: readonly SlottedKey[] = []

export function standingOf({ target, score }: RoundState): RoundStanding {
  return standingAt(target, score)
}

export function roundLoadout(round: RoundState): readonly SlottedKey[] {
  return round.powerups?.equipped ?? NO_KEYS
}

export function roundCharges(round: RoundState): HandCharges {
  return round.powerups ? chargesLeft(round.powerups) : {}
}

export function roundPending(round: RoundState, ctx: PlayContext): PendingChoice | null {
  return round.powerups ? pendingOf(round.powerups, ctx) : null
}

export function canPlayRound(round: RoundState, key: HandKey, ctx: PlayContext): boolean {
  return round.powerups ? canPlay(round.powerups, key, ctx) : false
}

export function cardTraitsOf(round: RoundState): CardTraits {
  const dealt = Object.entries(round.dealt)
  const traits = dealt.map(([card_id, card]) => [card_id, traitsOf(card)] as const)

  return Object.fromEntries(traits)
}

export function isDealt(round: RoundState, card_id: number): boolean {
  return card_id in round.dealt
}
