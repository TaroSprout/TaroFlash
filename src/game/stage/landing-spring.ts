import { gsap } from 'gsap'
import { clamp } from '@/utils/clamp'
import { onWallClock } from '@/utils/motion/wall-clock'

type Start = { from: number; speed: number; snap: number }

type Launch = Start & { onMove: (away: number, speed: number) => void }

const STEPS_PER_SECOND = 240
const LONGEST_SECONDS = 3
const LONGEST_STEPS = LONGEST_SECONDS * STEPS_PER_SECOND
const FULL_PULL_WITHIN = { stops: 1, share: 0.33 }
const AT_REST = { away: 1e-3, speed: 0.02 }

export function springHome({ onMove, ...start }: Launch) {
  const path = springPath(start)
  const last_step = path.length - 1
  const played = { step: 0 }

  const tween = gsap.to(played, {
    step: last_step,
    duration: last_step / STEPS_PER_SECOND,
    ease: 'none',
    onUpdate: () => {
      const away = pointOn(path, played.step)

      const speed = speedOn(path, played.step)

      onMove(away, speed)
    }
  })

  return onWallClock(tween)
}

export function springPath({ from, speed, snap }: Start): number[] {
  const reach = Math.max(FULL_PULL_WITHIN.stops, Math.abs(from) * FULL_PULL_WITHIN.share)
  const top_speed = Math.abs(from) * snap
  const path = [from]

  let away = from
  let velocity = clamp(speed, -top_speed, top_speed)

  while (path.length < LONGEST_STEPS && !isAtRest(away, velocity)) {
    const pull = clamp(away, -reach, reach) * snap ** 2

    velocity -= (pull + 2 * snap * velocity) / STEPS_PER_SECOND
    away += velocity / STEPS_PER_SECOND
    path.push(away)
  }

  return [...path, 0]
}

function isAtRest(away: number, velocity: number): boolean {
  return Math.abs(away) < AT_REST.away && Math.abs(velocity) < AT_REST.speed
}

function speedOn(path: number[], step: number): number {
  const last_step = path.length - 1
  const after = Math.min(Math.floor(step) + 1, last_step)

  return (path[after] - path[after - 1]) * STEPS_PER_SECOND
}

function pointOn(path: number[], step: number): number {
  const before = Math.floor(step)
  const after = Math.ceil(step)

  return gsap.utils.interpolate(path[before], path[after], step - before)
}
