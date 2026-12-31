import { gsap } from 'gsap'
import { InertiaPlugin } from 'gsap/InertiaPlugin'
import { clamp } from '@/utils/clamp'
import { onWallClock } from '@/utils/motion/wall-clock'
import type { TrackPosition } from './track-position'

gsap.registerPlugin(InertiaPlugin)

export type Release = { raw: number; speed: number; started_on: number; last_stop: number }

const RESISTANCE = 4
const COAST_SECONDS = { min: 0.2, max: 1 }
const BREAKS_FREE_AT = 12
const LANDING_SPEED = 10

export function stopAfter(release: Release): number {
  return isBreakingFree(release.speed) ? restingStop(release) : nextStop(release)
}

export function coast(position: TrackPosition, speed: number) {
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
    onUpdate: position.report
  })

  onWallClock(tween)

  return tween
}

function isBreakingFree(speed: number): boolean {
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
