import type { ParagraphGeometry } from '@/utils/reader/measure'

export function clampParagraph(index: number, total: number): number {
  if (total === 0) return 0

  const safe_index = Number.isFinite(index) ? index : 0
  const floored = Math.max(safe_index, 0)
  return Math.min(floored, total - 1)
}

function nearestMeasured(
  map: Map<number, ParagraphGeometry>,
  anchor_paragraph: number,
  total: number
): number | null {
  const anchor = clampParagraph(anchor_paragraph, total)

  if (map.has(anchor)) return anchor

  for (let r = 1; r < total; r++) {
    if (map.has(anchor + r)) return anchor + r
    if (map.has(anchor - r)) return anchor - r
  }

  return null
}

// The maximal block of already-measured paragraphs whose indices are contiguous
// and contain the anchor — the only run whose stitched coordinates are sound.
export function contiguousRun(
  map: Map<number, ParagraphGeometry>,
  anchor_paragraph: number,
  total: number
): ParagraphGeometry[] {
  if (map.size === 0) return []

  const anchor = nearestMeasured(map, anchor_paragraph, total)

  if (anchor === null) return []

  const run: ParagraphGeometry[] = []

  let lo = anchor
  while (map.has(lo - 1)) lo -= 1

  let hi = anchor
  while (map.has(hi + 1)) hi += 1

  for (let i = lo; i <= hi; i++) {
    const geometry = map.get(i)
    if (geometry) run.push(geometry)
  }

  return run
}
