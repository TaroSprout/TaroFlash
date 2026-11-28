import { gsap } from 'gsap'
import { motion } from '@/utils/motion/driver'
import { FADE_EASE, SETTLE_EASE } from './payout-awards'
import type { Motion, MotionContext } from '@/utils/motion/types'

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

export function releaseScore(dock: HTMLElement, { track, plate, chrome }: ScoreParts) {
  gsap.set([dock, track, plate, ...chrome], { clearProps: 'transform,opacity,clipPath' })
}

export function sweepStops(crossings: ScoreCrossing[]): number[] {
  const stops = crossings
    .filter((crossing, card) => crossings[card + 1]?.segment !== crossing.segment)
    .map(({ at }) => at)

  return stops.length > 0 ? stops : [1]
}

function addSweep(
  ctx: MotionContext,
  track: HTMLElement,
  stops: number[],
  onSweep: (ratio: number) => void
) {
  const sweep = { ratio: 0 }
  const ease = ctx.ease('out')
  const pause = `+=${ctx.seconds(SEGMENT_PAUSE)}`

  function onUpdate() {
    const clipPath = trackClip((1 - sweep.ratio) * TRACK_EMPTY)

    gsap.set(track, { clipPath })
    onSweep(sweep.ratio)
  }

  stops.forEach((ratio, leg) => {
    const from = leg === 0 ? 0 : stops[leg - 1]!
    const duration = ctx.seconds(SCORE_FILL * (ratio - from))
    const at = leg === 0 ? ctx.seconds(SCORE_OPEN) : pause

    ctx.tl.to(sweep, { ratio, duration, ease, onUpdate }, at)
  })
}

function addHold(ctx: MotionContext) {
  const hold = { duration: ctx.seconds(SCORE_HOLD) }

  ctx.tl.to({}, hold)
}

export function fillScore(crossings: ScoreCrossing[], onCross: (segment: number) => void): Motion {
  const stops = sweepStops(crossings)

  return motion(
    (el, ctx) => {
      let next = 0

      function cross(ratio: number) {
        while (next < crossings.length && crossings[next]!.at <= ratio) {
          onCross(crossings[next]!.segment)
          next++
        }
      }

      addSweep(ctx, el, stops, cross)
      addHold(ctx)
    },
    { promote: false }
  )
}

export function morphScore({ track, plate, chrome }: ScoreParts): Motion {
  return motion(
    (el, ctx) => {
      const slide = { duration: ctx.seconds(MORPH_SLIDE), ease: SETTLE_EASE }
      const fade = { opacity: 1, duration: ctx.seconds(MORPH_FADE), ease: FADE_EASE }
      const fade_at = ctx.seconds(MORPH_FADE_DELAY)

      ctx.tl.to(el, { y: 0, ...slide }, 0)
      ctx.tl.to(track, { x: 0, scaleX: 1, ...slide, clearProps: 'transform,clipPath' }, 0)
      ctx.tl.to([plate, ...chrome], { ...fade, clearProps: 'opacity' }, fade_at)
    },
    { clearOnComplete: true }
  )
}

export const popCount: Motion = motion(
  (el, ctx) => {
    const rise = { scale: POP_SCALE, duration: ctx.seconds(POP_DURATION * POP_PEAK) }
    const fall = { scale: 1, duration: ctx.seconds(POP_DURATION * (1 - POP_PEAK)) }
    const rise_ease = ctx.ease('out')
    const fall_ease = ctx.ease('in-out')

    ctx.tl.fromTo(el, { scale: 1 }, { ...rise, ease: rise_ease })
    ctx.tl.to(el, { ...fall, ease: fall_ease })
  },
  { clearOnComplete: true }
)

function fadeOut(raw: number): Motion {
  return motion(
    (el, ctx) => {
      const to = { opacity: 0, duration: ctx.seconds(raw), ease: FADE_EASE }

      ctx.tl.to(el, to)
    },
    { interrupt: 'snap-complete' }
  )
}

function leaveWith(leave: Motion) {
  return (el: Element, done: () => void) => {
    const handle = leave(el as HTMLElement)

    void handle.done.then(done)
  }
}

const heroFade = fadeOut(HERO_FADE)
const legendFade = fadeOut(LEGEND_FADE)

export const heroLeave = leaveWith(heroFade)

export const legendLeave = leaveWith(legendFade)
