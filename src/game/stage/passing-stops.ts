import type { TrackPosition } from './track-position'

const REACHED_WITHIN = 0.05

export function passingStops(position: TrackPosition, onPass?: () => void) {
  let passed = nearest()

  function nearest(): number {
    const at = position.at()

    return Math.round(at)
  }

  function restart() {
    passed = nearest()
  }

  function check() {
    const at = position.at()
    const reached = stopReached(at, passed)

    if (reached === passed) return

    passed = reached
    onPass?.()
  }

  return { restart, check }
}

export function stopReached(at: number, passed: number): number {
  const going_up = Math.floor(at + REACHED_WITHIN)
  const going_down = Math.ceil(at - REACHED_WITHIN)

  if (going_up > passed) return going_up
  if (going_down < passed) return going_down

  return passed
}
