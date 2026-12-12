import { gsap } from 'gsap'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'

export const FLY_AWAY_DURATION = 0.175
export const RETURN_STRETCH = 1.5
const FALL_DURATION = 0.48
const FALL_STAGGER = 0.045
const AT_REST = { xPercent: 0, x: 0, yPercent: 0, y: 0 }
const CLEAR_MARGIN = TRAVEL[24]

const LINE_FADE_DURATION = DURATIONS[200].s

const STOP = '[data-deal-stop]'
const CENTRED = '[data-centred]'
const LINE = '[data-deal-line]'

export type Reach = (clip: HTMLElement, stop: HTMLElement) => Clearance

type Clearance = { up: number; down: number; left: number; right: number }

export type RoundPathOptions = {
  instant?: boolean
  delay?: number
  stretch?: number
  onStart?: () => void
  outside?: Reach
}

export type RoundPathLeaveOptions = {
  instant?: boolean
  reach: Reach
}

export function roundPathLeave(
  el: HTMLElement,
  { instant = false, reach }: RoundPathLeaveOptions
): gsap.core.Timeline {
  const { centred, left, right } = stopsAround(el)
  const lines = linesOf(el)
  const fly = { duration: instant ? 0 : FLY_AWAY_DURATION, ease: 'in' }
  const timeline = gsap.timeline()
  const up = past(el, reach, 'up')
  const leftward = past(el, reach, 'left')
  const rightward = past(el, reach, 'right')

  if (centred) timeline.to(centred, { y: up, ...fly }, 0)
  if (left.length > 0) timeline.to(left, { x: leftward, ...fly }, 0)
  if (right.length > 0) timeline.to(right, { x: rightward, ...fly }, 0)

  timeline.to(lines, { opacity: 0, duration: instant ? 0 : LINE_FADE_DURATION, ease: 'out' }, 0)

  return timeline
}

export function roundPathFall(
  el: HTMLElement,
  { instant = false, reach }: RoundPathLeaveOptions
): gsap.core.Timeline {
  const stops = el.querySelectorAll<HTMLElement>(STOP)
  const lines = linesOf(el)
  const down = past(el, reach, 'down')
  const timeline = gsap.timeline()

  timeline.to(
    stops,
    {
      y: down,
      duration: instant ? 0 : FALL_DURATION,
      stagger: instant ? 0 : FALL_STAGGER,
      ease: 'in'
    },
    0
  )
  timeline.to(lines, { opacity: 0, duration: instant ? 0 : LINE_FADE_DURATION, ease: 'out' }, 0)

  return timeline
}

export function roundPathEnter(
  el: HTMLElement,
  { instant = false, delay = 0, stretch = 1, onStart, outside }: RoundPathOptions = {}
): gsap.core.Timeline {
  if (outside) placeOutside(el, outside)

  const stops = el.querySelectorAll<HTMLElement>(STOP)
  const lines = linesOf(el)
  const timeline = gsap.timeline({ delay: instant ? 0 : delay })

  if (onStart) timeline.call(onStart, undefined, 0)

  timeline.to(
    stops,
    {
      ...AT_REST,
      duration: instant ? 0 : FLY_AWAY_DURATION * stretch,
      ease: 'out',
      clearProps: 'transform'
    },
    0
  )
  timeline.to(
    lines,
    {
      opacity: 1,
      duration: instant ? 0 : LINE_FADE_DURATION * stretch,
      ease: 'out',
      clearProps: 'opacity'
    },
    0
  )

  return timeline
}

function placeOutside(el: HTMLElement, reach: Reach) {
  const placing = roundPathLeave(el, { instant: true, reach })

  placing.progress(1)
}

function past(clip: HTMLElement, reach: Reach, edge: keyof Clearance) {
  const axis = edge === 'up' || edge === 'down' ? 'y' : 'x'
  const sign = edge === 'right' || edge === 'down' ? 1 : -1

  return (_index: number, stop: HTMLElement) => {
    const from = gsap.getProperty(stop, axis)
    const clearance = reach(clip, stop)
    const distance = Math.max(clearance[edge], 0) + CLEAR_MARGIN

    return Number(from) + sign * distance
  }
}

function stopsAround(el: HTMLElement) {
  const found = el.querySelectorAll<HTMLElement>(STOP)
  const stops = Array.from(found)
  const index = stops.findIndex((stop) => stop.closest(CENTRED))
  const centred = stops[index] ?? null
  const split = index === -1 ? stops.length : index

  return { centred, left: stops.slice(0, split), right: stops.slice(split + 1) }
}

function linesOf(el: HTMLElement): NodeListOf<HTMLElement> {
  return el.querySelectorAll<HTMLElement>(LINE)
}
