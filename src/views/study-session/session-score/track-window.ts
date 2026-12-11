import type { TrackWindow } from '@/utils/animations/score-track'

export type WindowMark = { at: number; width: number }

export type FitInput = {
  marks: readonly WindowMark[]
  track_px: number
  span: number
  target_at: number
  gap_px: number
}

export function fullWindow(span: number): TrackWindow {
  return { from: 0, to: span }
}

export function fitWindow(input: FitInput): TrackWindow {
  const { marks, track_px, span, target_at } = input
  const full = fullWindow(span)
  const target = marks.find((mark) => mark.at === target_at)

  if (!target || span <= target_at || track_px <= 0) return full
  if (marks.length < 2 || marks.some((mark) => mark.width <= 0)) return full

  const most = targetInView(target, track_px, span)
  const sorted = [...marks].sort((a, b) => a.at - b.at)
  const needs = sorted.slice(1).map((mark, index) => {
    const prev = sorted[index]

    return fromToClear(prev, mark, input)
  })
  const separable = needs.filter((need) => Number.isFinite(need))
  const wanted = Math.max(0, ...separable)
  const most_in_view = Math.max(most, 0)
  const from = Math.min(wanted, most_in_view)

  return { from, to: span }
}

export function windowedAt(at: number, { from, to }: TrackWindow): number {
  if (to <= from) return 0

  return (at - from) / (to - from)
}

function fromToClear(left: WindowMark, right: WindowMark, input: FitInput): number {
  const { track_px, span, gap_px } = input
  const distance = right.at - left.at
  const need_px = (left.width + right.width) / 2 + gap_px

  if (distance <= 0) return Infinity

  const widest = (distance * track_px) / need_px

  return span - widest
}

function targetInView(target: WindowMark, track_px: number, span: number): number {
  const half = target.width / 2

  return (target.at * track_px - half * span) / (track_px - half)
}
