export type LabelBox = {
  rank: number
  left: number
  right: number
}

export function labelBlockers(boxes: readonly LabelBox[]): (number | null)[] {
  const blockers: (number | null)[] = boxes.map(() => null)
  const shown: number[] = []
  const ranked = boxes.map((_, index) => index).sort((a, b) => boxes[a].rank - boxes[b].rank)

  for (const index of ranked) {
    const blocker = shown.find((other) => overlaps(boxes[index], boxes[other]))

    if (blocker === undefined) shown.push(index)
    else blockers[index] = blocker
  }

  return blockers
}

function overlaps(a: LabelBox, b: LabelBox): boolean {
  return a.left < b.right && b.left < a.right
}
