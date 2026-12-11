import { gsap } from 'gsap'

export type SweepFill = {
  el: HTMLElement
  from: number
  to: number
}

export type SweepMark = {
  el: HTMLElement
  at: number
}

const FILL_DURATION = 0.6
const MARK_POP_DURATION = 0.35
const MARK_HIDDEN_SCALE = 0.4
const PERCENT = 100

export function hideTrack(fills: readonly HTMLElement[], marks: readonly HTMLElement[]) {
  gsap.set(fills, { width: '0%' })
  gsap.set(marks, { opacity: 0, scale: MARK_HIDDEN_SCALE })
}

export function placeTrack(fills: readonly SweepFill[], marks: readonly HTMLElement[]) {
  for (const fill of fills) {
    const width = percentOf(fill.to)

    gsap.set(fill.el, { width })
  }

  gsap.set(marks, { clearProps: 'transform,opacity' })
}

export function sweepTrack(
  fills: readonly SweepFill[],
  marks: readonly SweepMark[]
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  let waiting = [...marks]

  function popReached(front: number) {
    const reached = waiting.filter((mark) => mark.at <= front)

    waiting = waiting.filter((mark) => mark.at > front)
    reached.forEach((mark) => popMark(mark.el))
  }

  for (const fill of fills) {
    if (fill.to <= fill.from) continue

    const tween = sweepFill(fill, popReached)

    timeline.add(tween)
  }

  timeline.call(() => popReached(Infinity))

  return timeline
}

function sweepFill({ el, from, to }: SweepFill, onFront: (front: number) => void) {
  const start = { width: percentOf(from) }
  const end = { width: percentOf(to), duration: FILL_DURATION, ease: 'out' }
  const tween = gsap.fromTo(el, start, end)

  tween.eventCallback('onUpdate', () => onFront(from + (to - from) * tween.ratio))

  return tween
}

function popMark(el: HTMLElement) {
  const to = {
    opacity: 1,
    scale: 1,
    duration: MARK_POP_DURATION,
    ease: 'spring',
    clearProps: 'transform,opacity'
  }

  return gsap.to(el, to)
}

function percentOf(reach: number): string {
  return `${reach * PERCENT}%`
}
