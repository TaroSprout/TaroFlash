const HALVINGS = 50

export type Range = { from: number; to: number }

export function findCrossing(rising: (value: number) => number, { from, to }: Range): number {
  if (rising(from) >= 0) return from
  if (rising(to) <= 0) return to

  let below = from
  let above = to

  for (let halving = 0; halving < HALVINGS; halving++) {
    const middle = (below + above) / 2

    if (rising(middle) < 0) below = middle
    else above = middle
  }

  return above
}
