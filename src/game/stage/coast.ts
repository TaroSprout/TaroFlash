import { gsap } from 'gsap'
import { InertiaPlugin } from 'gsap/InertiaPlugin'
import { clamp } from '@/utils/clamp'
import { onWallClock } from '@/utils/motion/wall-clock'
import type { TrackPosition } from './track-position'

gsap.registerPlugin(InertiaPlugin)

type Release = { speed: number; started_on: number; last_stop: number }

const RESISTANCE = 4
const COAST_SECONDS = { min: 0.2, max: 1 }
const BREAKS_FREE_AT = 12
const LANDING_SPEED = 10

export function coast(position: TrackPosition, release: Release) {
  const { raw } = position
  const stop = isBreakingFree(release) ? restingStop(raw, release) : nextStop(raw, release)
  const top_speed = isBreakingFree(release) ? Infinity : Math.abs(stop - raw) * LANDING_SPEED
  const velocity = clamp(release.speed, -top_speed, top_speed)

  const tween = gsap.to(position, {
    inertia: {
      raw: { velocity, end: () => stop },
      resistance: RESISTANCE,
      duration: COAST_SECONDS
    },
    immediateRender: true,
    onUpdate: position.report
  })

  onWallClock(tween)

  return { tween, stop }
}

function isBreakingFree({ speed }: Release): boolean {
  return Math.abs(speed) >= BREAKS_FREE_AT
}

function restingStop(raw: number, { speed, last_stop }: Release): number {
  const nearest = Math.round(raw + speed / RESISTANCE)

  return clamp(nearest, 0, last_stop)
}

function nextStop(raw: number, release: Release): number {
  const { started_on, last_stop } = release
  const carried_to = Math.round(raw)
  const first = Math.min(started_on - 1, carried_to)
  const last = Math.max(started_on + 1, carried_to)
  const resting = restingStop(raw, release)
  const nearest = clamp(resting, first, last)

  return clamp(nearest, 0, last_stop)
}
