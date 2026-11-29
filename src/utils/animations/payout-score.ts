import { gsap } from 'gsap'
import { doneWhenSettled } from '@/utils/motion/interrupt'
import { FADE_EASE, SETTLE_EASE } from './payout-awards'
import type { Play } from '@/utils/motion/transition'

export type ScorePose = {
  y: number
  x: number
  scale_x: number
}

export type ScoreParts = {
  track: HTMLElement
  plate: HTMLElement
  chrome: HTMLElement[]
}

export type ScoreCrossing = {
  segment: number
  at: number
}

type PageOffset = {
  top: number
  left: number
}

const SCORE_OPEN = 0.192
const SCORE_FILL = 0.9216
const SCORE_HOLD = 0.7
const SEGMENT_PAUSE = 0.064
const MORPH_SLIDE = 0.352
const MORPH_FADE = 0.192
const MORPH_FADE_DELAY = 0.192
const HERO_FADE = 0.192
const LEGEND_FADE = 0.16
const POP_DURATION = 0.288
const POP_PEAK = 0.4
const POP_SCALE = 1.35
const TRACK_EMPTY = 100

function trackClip(hidden_percent: number) {
  return `inset(0% ${hidden_percent}% 0% 0% round 9999px)`
}

function pageOffset(el: HTMLElement): PageOffset {
  let top = 0
  let left = 0
  let node: Element | null = el

  while (node instanceof HTMLElement) {
    top += node.offsetTop
    left += node.offsetLeft
    node = node.offsetParent
  }

  return { top, left }
}

export function measureScore(frame: HTMLElement, dock: HTMLElement, track: HTMLElement): ScorePose {
  const frame_at = pageOffset(frame)
  const dock_at = pageOffset(dock)
  const track_at = pageOffset(track)

  const dock_centre = dock_at.top - frame_at.top + dock.offsetHeight / 2
  const scale_x = track.offsetWidth > 0 ? dock.offsetWidth / track.offsetWidth : 1

  return { y: frame.offsetHeight / 2 - dock_centre, x: dock_at.left - track_at.left, scale_x }
}

export function scoreCrossings(counts: number[]): ScoreCrossing[] {
  const total = counts.reduce((sum, count) => sum + count, 0)
  const segments = counts.flatMap((count, segment) => Array<number>(count).fill(segment))

  return segments.map((segment, card) => ({ segment, at: (card + 1) / total }))
}

export function placeHero(hero: HTMLElement, { y }: ScorePose) {
  gsap.set(hero, { y })
}

export function placeScore(dock: HTMLElement, parts: ScoreParts, pose: ScorePose) {
  const clipPath = trackClip(TRACK_EMPTY)

  gsap.set(dock, { y: pose.y })
  gsap.set(parts.track, {
    x: pose.x,
    scaleX: pose.scale_x,
    transformOrigin: 'left center',
    clipPath
  })
  gsap.set([parts.plate, ...parts.chrome], { opacity: 0 })
}

export function restScore(dock: HTMLElement, rest_y: number) {
  gsap.set(dock, { y: rest_y })
}

export function releaseScore(
  dock: HTMLElement,
  { track, plate, chrome }: ScoreParts,
  rest_y: number
) {
  gsap.set([dock, track, plate, ...chrome], { clearProps: 'transform,opacity,clipPath' })

  if (rest_y !== 0) restScore(dock, rest_y)
}

export function sweepStops(crossings: ScoreCrossing[]): number[] {
  const stops = crossings
    .filter((crossing, card) => crossings[card + 1]?.segment !== crossing.segment)
    .map(({ at }) => at)

  return stops.length > 0 ? stops : [1]
}

function addSweep(
  timeline: gsap.core.Timeline,
  track: HTMLElement,
  stops: number[],
  onSweep: (ratio: number) => void
) {
  const sweep = { ratio: 0 }
  const ease = 'out'
  const pause = `+=${SEGMENT_PAUSE}`

  function onUpdate() {
    const clipPath = trackClip((1 - sweep.ratio) * TRACK_EMPTY)

    gsap.set(track, { clipPath })
    onSweep(sweep.ratio)
  }

  stops.forEach((ratio, leg) => {
    const from = leg === 0 ? 0 : stops[leg - 1]!
    const duration = SCORE_FILL * (ratio - from)
    const at = leg === 0 ? SCORE_OPEN : pause

    timeline.to(sweep, { ratio, duration, ease, onUpdate }, at)
  })
}

function addHold(timeline: gsap.core.Timeline) {
  timeline.to({}, { duration: SCORE_HOLD })
}

export function fillScore(crossings: ScoreCrossing[], onCross: (segment: number) => void): Play {
  const stops = sweepStops(crossings)

  return (el) => {
    const timeline = gsap.timeline()
    let next = 0

    function cross(ratio: number) {
      while (next < crossings.length && crossings[next]!.at <= ratio) {
        onCross(crossings[next]!.segment)
        next++
      }
    }

    addSweep(timeline, el, stops, cross)
    addHold(timeline)

    return timeline
  }
}

export function morphScore({ track, plate, chrome }: ScoreParts, rest_y: number): Play {
  return (el) => {
    const timeline = gsap.timeline()
    const slide = { duration: MORPH_SLIDE, ease: SETTLE_EASE }
    const fade = { opacity: 1, duration: MORPH_FADE, ease: FADE_EASE }

    timeline.to(el, { y: rest_y, ...slide }, 0)
    timeline.to(track, { x: 0, scaleX: 1, ...slide, clearProps: 'transform,clipPath' }, 0)
    timeline.to([plate, ...chrome], { ...fade, clearProps: 'opacity' }, MORPH_FADE_DELAY)
    if (rest_y === 0) timeline.set(el, { clearProps: 'transform,opacity' })

    return timeline
  }
}

export const popCount: Play = (el) => {
  const timeline = gsap.timeline()
  const rise = { scale: POP_SCALE, duration: POP_DURATION * POP_PEAK, ease: 'out' }
  const fall = { scale: 1, duration: POP_DURATION * (1 - POP_PEAK), ease: 'in-out' }

  timeline.fromTo(el, { scale: 1 }, rise)
  timeline.to(el, fall)
  timeline.set(el, { clearProps: 'transform,opacity' })

  return timeline
}

function leaveWith(duration: number) {
  return (el: Element, done: () => void) => {
    const fade = gsap.to(el, { opacity: 0, duration, ease: FADE_EASE })

    doneWhenSettled(fade, done)
  }
}

export const heroLeave = leaveWith(HERO_FADE)

export const legendLeave = leaveWith(LEGEND_FADE)
