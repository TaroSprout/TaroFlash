import { gsap } from 'gsap'
import { InertiaPlugin } from 'gsap/InertiaPlugin'
import { clamp } from '@/utils/clamp'
import { onWallClock } from '@/utils/motion/wall-clock'
import type { TrackPosition } from './track-position'

gsap.registerPlugin(InertiaPlugin)

export type Release = {
  raw: number
  speed: number
  held_from: number
  started_on: number
  selected_stop: number
  last_stop: number
}

type Coast = { position: TrackPosition; speed: number; onMove: () => void }

export const RESISTANCE = 4
const COAST_SECONDS = { min: 0.2, max: 1 }
const BREAKS_FREE_AT = 12
const LANDING_SPEED = 10

export function stopAfter(release: Release, swipe_after?: number): number {
  if (swipe_after !== undefined) return swipedStop(release, swipe_after)

  return isBreakingFree(release.speed) ? restingStop(release) : nextStop(release)
}

export function coast({ position, speed, onMove }: Coast) {
  const to_go = Math.abs(position.from_selected)
  const top_speed = isBreakingFree(speed) ? Infinity : to_go * LANDING_SPEED
  const velocity = clamp(speed, -top_speed, top_speed)

  const tween = gsap.to(position, {
    inertia: {
      from_selected: { velocity, end: () => 0 },
      resistance: RESISTANCE,
      duration: COAST_SECONDS
    },
    immediateRender: true,
    onUpdate: onMove
  })

  onWallClock(tween)

  return tween
}

function swipedStop(release: Release, swipe_after: number): number {
  const { raw, speed, held_from, selected_stop, last_stop } = release
  const travelled = raw - held_from
  const way = Math.sign(travelled)
  const carried = travelled + speed / RESISTANCE
  const kept = Math.min(travelled * way, carried * way)
  const steps = kept > swipe_after ? way : 0

  return clamp(selected_stop + steps, 0, last_stop)
}

export function isBreakingFree(speed: number): boolean {
  return Math.abs(speed) >= BREAKS_FREE_AT
}

function restingStop({ raw, speed, last_stop }: Release): number {
  const nearest = Math.round(raw + speed / RESISTANCE)

  return clamp(nearest, 0, last_stop)
}

function nextStop(release: Release): number {
  const { raw, started_on, last_stop } = release
  const carried_to = Math.round(raw)
  const first = Math.min(started_on - 1, carried_to)
  const last = Math.max(started_on + 1, carried_to)
  const resting = restingStop(release)
  const nearest = clamp(resting, first, last)

  return clamp(nearest, 0, last_stop)
}
