import type { Stops } from './selected-stop'
import type { TrackPosition } from './track-position'

type PassingOptions = { position: TrackPosition; stops: Stops; onPass?: () => void }

export type PassingStops = ReturnType<typeof passingStops>

const REACHED_WITHIN = 0.05

export function passingStops({ position, stops, onPass }: PassingOptions) {
  let laid = stops()
  let passed = nearest()

  function nearest(): number {
    const at = position.at()

    return Math.round(at)
  }

  function restart() {
    passed = nearest()
  }

  function takeInStops() {
    const before = laid
    laid = stops()

    if (!isSameRow(before, laid)) restart()
  }

  function check() {
    const at = position.at()
    const reached = stopReached(at, passed)

    if (reached === passed) return

    passed = reached
    onPass?.()
  }

  return { takeInStops, check }
}

export function stopReached(at: number, passed: number): number {
  const going_up = Math.floor(at + REACHED_WITHIN)
  const going_down = Math.ceil(at - REACHED_WITHIN)

  if (going_up > passed) return going_up
  if (going_down < passed) return going_down

  return passed
}

function isSameRow(before: readonly string[], now: readonly string[]): boolean {
  return before.length === now.length && before.every((id, stop) => id === now[stop])
}
