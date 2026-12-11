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
import type { HandLeft, RoundScore, RoundState } from './types.ts'

const NO_KEYS: readonly SlottedKey[] = []

export function roundScore(round: RoundState): RoundScore {
  return round.score
}

export function roundLoadout(round: RoundState): readonly SlottedKey[] {
  return round.powerups?.equipped ?? NO_KEYS
}

export function targetOf(round: RoundState): number {
  return round.target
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

export function overdueIdsOf(round: RoundState): number[] {
  const dealt = Object.entries(round.dealt)
  const overdue = dealt.filter(([, card]) => card.overdue)

  return overdue.map(([card_id]) => Number(card_id))
}

export function isDealt(round: RoundState, card_id: number): boolean {
  return card_id in round.dealt
}

export function handLeftOf(round: RoundState): HandLeft {
  const size = Object.keys(round.dealt).length

  return { left: size - round.answers.length, size }
}
