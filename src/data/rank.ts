import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing'

export type RankNeighbours = { prev: string | null; next: string | null }

export type Ranked = { rank?: string | null }

export function rankBetween({ prev, next }: RankNeighbours): string {
  return generateKeyBetween(prev, next)
}

export function ranksBetween({ prev, next }: RankNeighbours, count: number): string[] {
  return generateNKeysBetween(prev, next, count)
}

export function resolveRankNeighbours(
  cards: Ranked[],
  slot: number,
  tail_rank: string | null = null
): RankNeighbours {
  return {
    prev: rankAt(cards, slot - 1, -1),
    next: rankAt(cards, slot, 1) ?? tail_rank
  }
}

function rankAt(cards: Ranked[], start: number, step: number): string | null {
  for (let i = start; i >= 0 && i < cards.length; i += step) {
    if (cards[i]?.rank) return cards[i]!.rank!
  }

  return null
}
