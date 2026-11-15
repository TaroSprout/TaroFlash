import type { CursorBox } from '@/utils/animations/reader-cursor'

export type WordRange = { lo: number; hi: number }

const PAD_X = 3
const PAD_Y = 2

const LINE_SNAP = 4

export function wordEl(content: HTMLElement | null, index: number): HTMLElement | null {
  return content?.querySelector(`[data-word-index="${index}"]`) ?? null
}

export function wordBaseEl(content: HTMLElement | null, index: number): HTMLElement | null {
  const el = wordEl(content, index)
  return el?.querySelector<HTMLElement>('[data-word-base]') ?? el
}

export function wordIndexAt(content: HTMLElement | null, x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)?.closest('[data-word-index]')

  if (!el || !content?.contains(el)) return null

  const raw_index = el.getAttribute('data-word-index')
  return Number(raw_index)
}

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

export function unionRects(rects: DOMRect[]): DOMRect | null {
  let box: DOMRect | null = null
  for (const rect of rects) box = box ? unionRect(box, rect) : rect
  return box
}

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
