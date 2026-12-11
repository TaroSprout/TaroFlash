import { gsap } from 'gsap'

export type SweepFill = {
  el: HTMLElement
  from: number
  to: number
}

export type SweepMark = {
  el: HTMLElement
  label: HTMLElement
  at: number
  blocker: HTMLElement | null
  is_milestone: boolean
}

export type SweepHooks = {
  onLand: () => void
  onMilestone?: (step: number) => void
}

const FILL_DURATION = 0.6
const MARK_POP_DURATION = 0.45
const MARK_FADE_IN_DURATION = 0.1
const MARK_HIDDEN_SCALE = 0.15
const MARK_POP_EASE = 'spring-strong'
const LABEL_FADE_DURATION = 0.25
const LAND_DURATION = Math.max(MARK_POP_DURATION, LABEL_FADE_DURATION)
const PERCENT = 100

export function hideTrack(fills: readonly HTMLElement[], marks: readonly HTMLElement[]) {
  gsap.set(fills, { width: '0%' })
  gsap.set(marks, { opacity: 0, scale: MARK_HIDDEN_SCALE })
}

export function placeTrack(fills: readonly SweepFill[], marks: readonly SweepMark[]) {
  const mark_els = marks.map((mark) => mark.el)
  const labels = marks.map((mark) => mark.label)

  for (const fill of fills) {
    const width = percentOf(fill.to)

    gsap.set(fill.el, { width })
  }

  gsap.killTweensOf([...mark_els, ...labels])
  gsap.set(mark_els, { clearProps: 'transform,opacity' })
  gsap.set(labels, { clearProps: 'opacity' })
}

export function sweepTrack(
  fills: readonly SweepFill[],
  marks: readonly SweepMark[],
  { onLand, onMilestone }: SweepHooks
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  const popped: SweepMark[] = []
  let milestones = 0
  let waiting = [...marks]

  function popReached(front: number) {
    const reached = waiting.filter((mark) => mark.at <= front)

    waiting = waiting.filter((mark) => mark.at > front)
    reached.forEach(reveal)
  }

  function reveal(mark: SweepMark) {
    const is_blocked = popped.some((other) => other.el === mark.blocker)
    const losers = popped.filter((other) => other.blocker === mark.el)

    if (is_blocked) gsap.set(mark.label, { opacity: 0 })

    popMark(mark.el)
    if (mark.is_milestone) onMilestone?.(milestones++)
    losers.forEach((loser) => fadeLabel(loser.label))
    popped.push(mark)
  }

  for (const fill of fills) {
    if (fill.to <= fill.from) continue

    const tween = sweepFill(fill, popReached)

    timeline.add(tween)
  }

  timeline.call(() => popReached(Infinity))
  timeline.call(onLand, [], `+=${LAND_DURATION}`)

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
  const fade_in = { opacity: 1, duration: MARK_FADE_IN_DURATION, ease: 'out' }
  const pop = {
    scale: 1,
    duration: MARK_POP_DURATION,
    ease: MARK_POP_EASE,
    clearProps: 'transform,opacity'
  }

  gsap.to(el, fade_in)

  return gsap.to(el, pop)
}

function fadeLabel(el: HTMLElement) {
  return gsap.to(el, { opacity: 0, duration: LABEL_FADE_DURATION, ease: 'out' })
}

function percentOf(reach: number): string {
  return `${reach * PERCENT}%`
}
