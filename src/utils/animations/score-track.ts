import { gsap } from 'gsap'

export type SweepFill = {
  el: HTMLElement
  from: number
  to: number
  is_anchored: boolean
}

export type SweepMark = {
  el: HTMLElement
  label: HTMLElement
  at: number
  blocker: HTMLElement | null
  is_milestone: boolean
}

export type TrackWindow = { from: number; to: number }

export type SweepView = {
  windowed: readonly HTMLElement[]
  span: number
  start: TrackWindow
  end: TrackWindow
}

export type SweepTrack = {
  fills: readonly SweepFill[]
  marks: readonly SweepMark[]
  view: SweepView
}

export type SweepHooks = {
  onLand: () => void
  onStop?: (step: number) => void
}

const SWEEP_LEG = 0.3
const STOP_SLACK = 1e-6
const MARK_POP_DURATION = 0.25
const MARK_FADE_IN_DURATION = 0.05
const MARK_HIDDEN_SCALE = 0.15
const MARK_POP_EASE = 'spring-strong'
const LABEL_FADE_DURATION = 0.25
const LAND_DURATION = Math.max(MARK_POP_DURATION, LABEL_FADE_DURATION)
const PERCENT = 100
const WINDOW_EASE = 'out'
const WINDOW_VARS = ['--track-from', '--track-to'] as const

export function hideTrack(
  fills: readonly HTMLElement[],
  marks: readonly HTMLElement[],
  view: SweepView
) {
  gsap.set(fills, { width: '0%' })
  gsap.set(marks, { opacity: 0, scale: MARK_HIDDEN_SCALE })
  setWindow(view.windowed, view.start)
}

export function placeTrack({ fills, marks, view }: SweepTrack) {
  const mark_els = marks.map((mark) => mark.el)
  const labels = marks.map((mark) => mark.label)

  for (const fill of fills) {
    const width = widthOf(fill, fill.to, view.span)

    gsap.set(fill.el, { width })
  }

  gsap.killTweensOf([...mark_els, ...labels])
  gsap.set(mark_els, { clearProps: 'transform,opacity' })
  gsap.set(labels, { clearProps: 'opacity' })
  clearWindow(view.windowed)
}

export function sweepTrack(
  { fills, marks, view }: SweepTrack,
  { onLand, onStop }: SweepHooks
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  const front = { at: 0 }
  const popped: SweepMark[] = []
  const bar_end = barEndOf(fills)
  const ease = gsap.parseEase(WINDOW_EASE)
  let waiting = [...marks]

  function paint() {
    for (const fill of fills) {
      const width = widthOf(fill, front.at, view.span)

      gsap.set(fill.el, { width })
    }

    paintWindow()
    popReached(front.at)
  }

  function paintWindow() {
    const passed = passedShare(front.at, view.start.to, bar_end)
    const k = ease(passed)
    const window = {
      from: lerp(view.start.from, view.end.from, k),
      to: lerp(view.start.to, view.end.to, k)
    }

    setWindow(view.windowed, window)
  }

  function popReached(reached_at: number) {
    const reach = reached_at + STOP_SLACK
    const reached = waiting.filter((mark) => mark.at <= reach)

    waiting = waiting.filter((mark) => mark.at > reach)
    reached.forEach(reveal)
  }

  function reveal(mark: SweepMark) {
    const is_blocked = popped.some((other) => other.el === mark.blocker)
    const losers = popped.filter((other) => other.blocker === mark.el)

    if (is_blocked) gsap.set(mark.label, { opacity: 0 })

    popMark(mark.el)
    losers.forEach((loser) => fadeLabel(loser.label))
    popped.push(mark)
  }

  legStops(fills, marks).forEach((stop, step) => {
    const leg = gsap.to(front, { at: stop, duration: SWEEP_LEG, ease: 'none' })

    leg.eventCallback('onUpdate', paint)
    leg.eventCallback('onComplete', () => onStop?.(step))
    timeline.add(leg)
  })

  timeline.call(() => popReached(Infinity))
  timeline.call(onLand, [], `+=${LAND_DURATION}`)

  return timeline
}

function legStops(fills: readonly SweepFill[], marks: readonly SweepMark[]): number[] {
  const score_ends = fills.filter((fill) => !fill.is_anchored).map((fill) => fill.to)
  const score_at = Math.max(0, ...score_ends)
  const bar_end = barEndOf(fills)
  const milestones = marks.filter((mark) => mark.is_milestone).map((mark) => mark.at)
  const stops = [score_at, bar_end, ...milestones]
    .filter((at) => at > 0 && at <= bar_end + STOP_SLACK)
    .sort((a, b) => a - b)

  return stops.filter((stop, index) => index === 0 || stop - stops[index - 1] > STOP_SLACK)
}

function barEndOf(fills: readonly SweepFill[]): number {
  const bar_ends = fills.map((fill) => fill.to)

  return Math.max(0, ...bar_ends)
}

function widthOf({ from, to, is_anchored }: SweepFill, front: number, span: number): string {
  const reach = Math.min(front, to)
  const length = is_anchored ? Math.max(0, reach - from) : reach

  return percentOf(length / span)
}

function passedShare(front: number, window_end: number, bar_end: number): number {
  if (bar_end <= window_end) return front >= bar_end ? 1 : 0

  const share = (front - window_end) / (bar_end - window_end)

  const floored = Math.max(share, 0)

  return Math.min(floored, 1)
}

function lerp(start: number, end: number, k: number): number {
  return start + (end - start) * k
}

function setWindow(windowed: readonly HTMLElement[], { from, to }: TrackWindow) {
  gsap.set(windowed, { [WINDOW_VARS[0]]: from, [WINDOW_VARS[1]]: to })
}

function clearWindow(windowed: readonly HTMLElement[]) {
  for (const el of windowed) {
    for (const name of WINDOW_VARS) el.style.removeProperty(name)
  }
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

function percentOf(share: number): string {
  return `${share * PERCENT}%`
}
