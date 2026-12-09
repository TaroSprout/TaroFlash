import { gsap } from 'gsap'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'
import { FLY_AWAY_DURATION } from './round-path-deal'
import { staggerIn, staggerOut } from './stagger-deal'

const TILE_RISE_DURATION = DURATIONS[200].s
export const TILE_DROP_DURATION = DURATIONS[150].s
const TILE_TRAVEL = TRAVEL[48]
export const TILE_STAGGER = 0.035
export const TILE_STAGGER_SPREAD = DURATIONS[300].s
export const TILE_LEAVE_STAGGER = TILE_STAGGER / 2
export const TILE_LEAVE_STAGGER_SPREAD = DURATIONS[150].s
const CLEARED_SHARE = 0.85
export const TILE_RISE_DELAY = FLY_AWAY_DURATION * CLEARED_SHARE

const TILE = '[data-deal-tile]'
const SLOT = '[data-deal-slot]'

export type Tick = () => void
export type Sight = (root: HTMLElement, tile: HTMLElement) => boolean

export type HandTilesOptions = {
  instant?: boolean
  delay?: number
  tick?: Tick
  seen?: Sight
}

type TileTicks = {
  tick: Tick
  start: number
  each: number
  instant: boolean
}

export function handTilesEnter(
  el: HTMLElement,
  { instant = false, delay = TILE_RISE_DELAY, tick = silent, seen = always }: HandTilesOptions = {}
): gsap.core.Timeline {
  const { shown } = tilesOf(el, seen)
  const each = instant ? 0 : staggerFor(shown.length, TILE_STAGGER, TILE_STAGGER_SPREAD)
  const start = instant ? 0 : delay

  const rise = staggerIn(shown, {
    travel: TILE_TRAVEL,
    duration: TILE_RISE_DURATION,
    each,
    delay: start,
    instant
  })

  const timeline = gsap.timeline().add(rise, 0)
  const descend = descendSlots(el, { instant, start })

  if (descend) timeline.add(descend, 0)

  return tickingTiles(timeline, shown.length, { tick, start, each, instant })
}

export function handTilesLeave(
  el: HTMLElement,
  { instant = false, tick = silent, seen = always }: HandTilesOptions = {}
): gsap.core.Timeline {
  const { shown, hidden } = tilesOf(el, seen)
  const each = instant ? 0 : staggerFor(shown.length, TILE_LEAVE_STAGGER, TILE_LEAVE_STAGGER_SPREAD)

  const drop = staggerOut(shown, {
    travel: TILE_TRAVEL,
    duration: TILE_DROP_DURATION,
    each,
    instant
  })

  const timeline = gsap.timeline().add(drop, 0)
  const ascend = ascendSlots(el, { instant })

  if (hidden.length > 0) timeline.set(hidden, { opacity: 0 }, 0)
  if (ascend) timeline.add(ascend, 0)

  return tickingTiles(timeline, shown.length, { tick, start: 0, each, instant })
}

function descendSlots(
  el: HTMLElement,
  { instant, start }: { instant: boolean; start: number }
): gsap.core.Tween | null {
  const slots = slotsOf(el)

  if (slots.length === 0) return null

  return staggerIn(slots, {
    travel: -TILE_TRAVEL,
    duration: TILE_RISE_DURATION,
    each: TILE_STAGGER,
    delay: start,
    instant
  })
}

function ascendSlots(el: HTMLElement, { instant }: { instant: boolean }): gsap.core.Tween | null {
  const slots = slotsOf(el)

  if (slots.length === 0) return null

  return staggerOut(slots, {
    travel: -TILE_TRAVEL,
    duration: TILE_DROP_DURATION,
    each: TILE_LEAVE_STAGGER,
    instant
  })
}

function slotsOf(el: HTMLElement): HTMLElement[] {
  const found = el.querySelectorAll<HTMLElement>(SLOT)

  return Array.from(found)
}

function tilesOf(el: HTMLElement, seen: Sight) {
  const found = el.querySelectorAll<HTMLElement>(TILE)
  const tiles = Array.from(found)
  const in_deal_order = byDealOrder(tiles)
  const shown = tiles.filter((tile) => seen(el, tile)).sort(in_deal_order)
  const hidden = tiles.filter((tile) => !shown.includes(tile))

  return { shown, hidden }
}

function tickingTiles(
  timeline: gsap.core.Timeline,
  count: number,
  { tick, start, each, instant }: TileTicks
): gsap.core.Timeline {
  const ticks = instant ? Math.min(count, 1) : count

  for (let index = 0; index < ticks; index++) {
    timeline.call(tick, undefined, start + index * each)
  }

  if (instant) timeline.progress(1)

  return timeline
}

function byDealOrder(tiles: HTMLElement[]) {
  return (a: HTMLElement, b: HTMLElement) => dealOrderOf(a, tiles) - dealOrderOf(b, tiles)
}

function dealOrderOf(tile: HTMLElement, tiles: HTMLElement[]): number {
  const order = tile.dataset.dealOrder

  return order ? Number(order) : tiles.indexOf(tile)
}

function silent() {}

function always() {
  return true
}

function staggerFor(count: number, each: number, spread: number): number {
  if (count < 2) return each

  return Math.min(each, spread / (count - 1))
}
