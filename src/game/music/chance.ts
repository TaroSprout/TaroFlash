import type { Random } from '@/utils/shuffle'

export type Range = { least: number; most: number }

export function between({ least, most }: Range, random: Random): number {
  return least + random() * (most - least)
}

export function pickByOdds<T>(items: readonly T[], oddsOf: (item: T) => number, random: Random): T {
  const total = items.reduce((sum, item) => sum + oddsOf(item), 0)
  let left = random() * total

  return items.find((item) => (left -= oddsOf(item)) < 0) ?? items[0]
}
