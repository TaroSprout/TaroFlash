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

const STOP = '[data-deal-stop]'
const CENTRED = '[data-centred]'
const LINE = '[data-deal-line]'
const TILE = '[data-deal-tile]'

export type HandDealOptions = {
  instant?: boolean
}

type Instant = () => boolean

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
  { instant = false }: HandDealOptions = {}
): gsap.core.Timeline {
  const stops = el.querySelectorAll<HTMLElement>(STOP)
  const lines = linesOf(el)
  const timeline = gsap.timeline()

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
  { instant = false }: HandDealOptions = {}
): gsap.core.Tween {
  const tiles = tilesOf(el)
  const each = instant ? 0 : staggerFor(tiles.length)

  return gsap.fromTo(
    tiles,
    { y: TILE_TRAVEL, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: instant ? 0 : TILE_RISE_DURATION,
      ease: 'spring',
      stagger: each,
      clearProps: 'transform,opacity'
    }
  )
}

export function handTilesLeave(
  el: HTMLElement,
  { instant = false }: HandDealOptions = {}
): gsap.core.Tween {
  const tiles = tilesOf(el)
  const each = instant ? 0 : staggerFor(tiles.length)

  return gsap.to(tiles, {
    y: TILE_TRAVEL,
    opacity: 0,
    duration: instant ? 0 : TILE_DROP_DURATION,
    ease: 'in',
    stagger: { each, from: 'end' }
  })
}

export function roundPathSwap(instant: Instant) {
  const enter = playing(roundPathEnter, instant)
  const leave = playing(roundPathLeave, instant)

  return motionTransition(enter, leave)
}

export function handTilesSwap(instant: Instant) {
  const enter = playing(handTilesEnter, instant)
  const leave = playing(handTilesLeave, instant)

  return motionTransition(enter, leave)
}

function playing(play: DealPlay, instant: Instant): Play {
  return (el) => {
    const options = { instant: instant() }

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

function staggerFor(count: number): number {
  if (count < 2) return TILE_STAGGER

  return Math.min(TILE_STAGGER, TILE_STAGGER_SPREAD / (count - 1))
}
