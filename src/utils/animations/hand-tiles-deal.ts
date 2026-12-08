import { gsap } from 'gsap'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'
import { FLY_AWAY_DURATION } from './round-path-deal'

const TILE_RISE_DURATION = DURATIONS[200].s
export const TILE_DROP_DURATION = DURATIONS[150].s
const TILE_TRAVEL = TRAVEL[48]
export const TILE_STAGGER = 0.035
export const TILE_STAGGER_SPREAD = DURATIONS[300].s
export const TILE_LEAVE_STAGGER = TILE_STAGGER / 2
export const TILE_LEAVE_STAGGER_SPREAD = DURATIONS[150].s
export const TILE_RISE_DELAY = FLY_AWAY_DURATION / 2

const TILE = '[data-deal-tile]'

export type Tick = () => void

export type HandTilesOptions = {
  instant?: boolean
  delay?: number
  tick?: Tick
}

type TileTicks = {
  tick: Tick
  start: number
  each: number
  instant: boolean
}

export function handTilesEnter(
  el: HTMLElement,
  { instant = false, delay = TILE_RISE_DELAY, tick = silent }: HandTilesOptions = {}
): gsap.core.Timeline {
  const tiles = tilesOf(el)
  const each = instant ? 0 : staggerFor(tiles.length, TILE_STAGGER, TILE_STAGGER_SPREAD)
  const start = instant ? 0 : delay

  const rise = gsap.fromTo(
    tiles,
    { y: TILE_TRAVEL, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: instant ? 0 : TILE_RISE_DURATION,
      ease: 'spring',
      delay: start,
      stagger: each,
      clearProps: 'transform,opacity'
    }
  )

  return tickingTiles(rise, tiles.length, { tick, start, each, instant })
}

export function handTilesLeave(
  el: HTMLElement,
  { instant = false, tick = silent }: HandTilesOptions = {}
): gsap.core.Timeline {
  const tiles = tilesOf(el)
  const each = instant ? 0 : staggerFor(tiles.length, TILE_LEAVE_STAGGER, TILE_LEAVE_STAGGER_SPREAD)

  const drop = gsap.to(tiles, {
    y: TILE_TRAVEL,
    opacity: 0,
    duration: instant ? 0 : TILE_DROP_DURATION,
    ease: 'out',
    stagger: { each, from: 'end' }
  })

  return tickingTiles(drop, tiles.length, { tick, start: 0, each, instant })
}

function tilesOf(el: HTMLElement): NodeListOf<HTMLElement> {
  return el.querySelectorAll<HTMLElement>(TILE)
}

function tickingTiles(
  tween: gsap.core.Tween,
  count: number,
  { tick, start, each, instant }: TileTicks
): gsap.core.Timeline {
  const timeline = gsap.timeline().add(tween, 0)
  const ticks = instant ? Math.min(count, 1) : count

  for (let index = 0; index < ticks; index++) {
    timeline.call(tick, undefined, start + index * each)
  }

  if (instant) timeline.progress(1)

  return timeline
}

function silent() {}

function staggerFor(count: number, each: number, spread: number): number {
  if (count < 2) return each

  return Math.min(each, spread / (count - 1))
}
