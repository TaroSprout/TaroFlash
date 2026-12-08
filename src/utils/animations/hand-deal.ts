import { gsap } from 'gsap'
import { motionTransition, type Play } from '@/utils/motion/transition'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'

export const FLY_AWAY_DURATION = 0.5
const FLY_UP = { yPercent: -100, y: '-100vh' }
const FLY_LEFT = { xPercent: -100, x: '-100vw' }
const FLY_RIGHT = { xPercent: 100, x: '100vw' }
const AT_REST = { xPercent: 0, x: 0, yPercent: 0, y: 0 }

const RETURN_DURATION = DURATIONS[300].s
const LINE_FADE_DURATION = DURATIONS[200].s
const TILE_RISE_DURATION = DURATIONS[200].s
const TILE_DROP_DURATION = DURATIONS[150].s
const TILE_TRAVEL = TRAVEL[48]
export const TILE_STAGGER = 0.035
export const TILE_STAGGER_SPREAD = DURATIONS[300].s
export const TILE_LEAVE_STAGGER = TILE_STAGGER / 2
export const TILE_LEAVE_STAGGER_SPREAD = DURATIONS[150].s
export const TILE_RISE_DELAY = FLY_AWAY_DURATION / 2
export const RETURN_OVERLAP = TILE_DROP_DURATION / 2

const STOP = '[data-deal-stop]'
const CENTRED = '[data-centred]'
const LINE = '[data-deal-line]'
const TILE = '[data-deal-tile]'

export type HandDealOptions = {
  instant?: boolean
  delay?: number
  tick?: Tick
}

type Instant = () => boolean

type Tick = () => void

type TileTicks = {
  tick: Tick
  start: number
  each: number
  instant: boolean
}

type DealPlay = (el: HTMLElement, options: HandDealOptions) => gsap.core.Animation

export function roundPathLeave(
  el: HTMLElement,
  { instant = false }: HandDealOptions = {}
): gsap.core.Timeline {
  const { centred, left, right } = stopsAround(el)
  const lines = linesOf(el)
  const fly = { duration: instant ? 0 : FLY_AWAY_DURATION, ease: 'out' }
  const timeline = gsap.timeline()

  if (centred) timeline.to(centred, { ...FLY_UP, ...fly }, 0)
  if (left.length > 0) timeline.to(left, { ...FLY_LEFT, ...fly }, 0)
  if (right.length > 0) timeline.to(right, { ...FLY_RIGHT, ...fly }, 0)

  timeline.to(lines, { opacity: 0, duration: instant ? 0 : LINE_FADE_DURATION, ease: 'out' }, 0)

  return timeline
}

export function roundPathEnter(
  el: HTMLElement,
  { instant = false, delay = 0 }: HandDealOptions = {}
): gsap.core.Timeline {
  const stops = el.querySelectorAll<HTMLElement>(STOP)
  const lines = linesOf(el)
  const timeline = gsap.timeline({ delay: instant ? 0 : delay })

  timeline.to(
    stops,
    {
      ...AT_REST,
      duration: instant ? 0 : RETURN_DURATION,
      ease: 'out',
      clearProps: 'transform'
    },
    0
  )
  timeline.to(
    lines,
    {
      opacity: 1,
      duration: instant ? 0 : LINE_FADE_DURATION,
      ease: 'out',
      clearProps: 'opacity'
    },
    0
  )

  return timeline
}

export function handTilesEnter(
  el: HTMLElement,
  { instant = false, delay = TILE_RISE_DELAY, tick = silent }: HandDealOptions = {}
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
  { instant = false, tick = silent }: HandDealOptions = {}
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

export function handDealSwaps(instant: Instant, tick: Tick) {
  let grid_leave: gsap.core.Animation | null = null

  function returnDelay(): number {
    if (!grid_leave) return 0

    const remaining = grid_leave.duration() - grid_leave.time()

    return Math.max(0, remaining - RETURN_OVERLAP)
  }

  function leaveGrid(el: HTMLElement, options: HandDealOptions): gsap.core.Animation {
    grid_leave = handTilesLeave(el, options)

    return grid_leave
  }

  function enterPath(el: HTMLElement, options: HandDealOptions): gsap.core.Animation {
    const delay = returnDelay()

    return roundPathEnter(el, { ...options, delay })
  }

  const path_enter = playing(enterPath, instant)
  const path_leave = playing(roundPathLeave, instant)
  const tiles_enter = playing(handTilesEnter, instant, tick)
  const tiles_leave = playing(leaveGrid, instant, tick)
  const path = motionTransition(path_enter, path_leave)
  const hand = motionTransition(tiles_enter, tiles_leave)

  return { path, hand }
}

function playing(play: DealPlay, instant: Instant, tick?: Tick): Play {
  return (el) => {
    const options = { instant: instant(), tick }

    return play(el, options)
  }
}

function stopsAround(el: HTMLElement) {
  const found = el.querySelectorAll<HTMLElement>(STOP)
  const stops = Array.from(found)
  const centred = el.querySelector<HTMLElement>(`${STOP}${CENTRED}`)
  const index = centred ? stops.indexOf(centred) : stops.length

  return { centred, left: stops.slice(0, index), right: stops.slice(index + 1) }
}

function linesOf(el: HTMLElement): NodeListOf<HTMLElement> {
  return el.querySelectorAll<HTMLElement>(LINE)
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
