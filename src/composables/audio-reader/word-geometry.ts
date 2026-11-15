import type { CursorBox } from '@/utils/animations/reader-cursor'

export type WordRange = { lo: number; hi: number }

// How far each highlight bleeds past the text on every side, so it reads as a
// padded pill rather than a tight box.
const PAD_X = 3
const PAD_Y = 2

// Group selected words into per-visual-line boxes. Words within LINE_SNAP px
// of each other vertically land in the same bucket; each bucket becomes one pill.
const LINE_SNAP = 4

/** Locate a word's element within the content by its stable index attribute. */
export function wordEl(content: HTMLElement | null, index: number): HTMLElement | null {
  return content?.querySelector(`[data-word-index="${index}"]`) ?? null
}

// The word's base-text element — the ruby minus its `<rt>` reading — so
// measurements cover only the main text, not the furigana band above it.
// Falls back to the word element itself when there's no base marker.
export function wordBaseEl(content: HTMLElement | null, index: number): HTMLElement | null {
  const el = wordEl(content, index)
  return el?.querySelector<HTMLElement>('[data-word-base]') ?? el
}

/** The word index at viewport point (x, y), or null when none is there. */
export function wordIndexAt(content: HTMLElement | null, x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)?.closest('[data-word-index]')

  if (!el || !content?.contains(el)) return null

  const raw_index = el.getAttribute('data-word-index')
  return Number(raw_index)
}

/**
 * The selected term, reconstructed from each word's `data-word-text` rather
 * than the DOM range's text — a range's `.toString()` would also pull in the
 * furigana `<rt>` annotations and corrupt the term.
 */
export function rangeText(content: HTMLElement | null, { lo, hi }: WordRange): string {
  let text = ''
  for (let i = lo; i <= hi; i++) text += wordEl(content, i)?.dataset.wordText ?? ''
  return text
}

export function orderedRange(a: number, b: number): WordRange {
  return { lo: Math.min(a, b), hi: Math.max(a, b) }
}

function unionRect(a: DOMRect, b: DOMRect): DOMRect {
  const left = Math.min(a.left, b.left)
  const top = Math.min(a.top, b.top)
  const right = Math.max(a.right, b.right)
  const bottom = Math.max(a.bottom, b.bottom)
  return new DOMRect(left, top, right - left, bottom - top)
}

// Bounding rect of the given word base-text rects. Each is unioned individually
// — a DOM range across the rubies would re-include the intermediate `<rt>`
// annotations and inflate the box upward.
export function unionRects(rects: DOMRect[]): DOMRect | null {
  let box: DOMRect | null = null
  for (const rect of rects) box = box ? unionRect(box, rect) : rect
  return box
}

// Map a viewport rect onto the content's own coordinate space, where the
// absolutely-positioned pills live, padded out into a pill shape.
export function padBox(base: DOMRect, rect: DOMRect): CursorBox {
  return {
    left: rect.left - base.left - PAD_X,
    top: rect.top - base.top - PAD_Y,
    width: rect.width + PAD_X * 2,
    height: rect.height + PAD_Y * 2
  }
}

export function lineBoxes(base: DOMRect, rects: DOMRect[]): CursorBox[] {
  type Bucket = { top: number; bottom: number; left: number; right: number }
  const buckets = new Map<number, Bucket>()

  for (const r of rects) {
    const key = Math.round(r.top / LINE_SNAP) * LINE_SNAP
    const b = buckets.get(key)
    if (b) {
      b.left = Math.min(b.left, r.left)
      b.right = Math.max(b.right, r.right)
      b.top = Math.min(b.top, r.top)
      b.bottom = Math.max(b.bottom, r.bottom)
    } else {
      buckets.set(key, { top: r.top, bottom: r.bottom, left: r.left, right: r.right })
    }
  }

  return [...buckets.values()]
    .sort((a, b) => a.top - b.top)
    .map((b) => ({
      left: b.left - base.left - PAD_X,
      top: b.top - base.top - PAD_Y,
      width: b.right - b.left + PAD_X * 2,
      height: b.bottom - b.top + PAD_Y * 2
    }))
}
