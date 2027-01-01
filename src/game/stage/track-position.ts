import { clamp } from '@/utils/clamp'
import type { SelectedStop } from './selected-stop'

const GIVE_PAST_END = 0.5
const AT_REST_WITHIN = 1e-6

export type TrackPosition = ReturnType<typeof trackPosition>

export function trackPosition(selection: SelectedStop) {
  const { selected_stop, select, lastStop } = selection
  const followers = new Set<() => void>()
  const position = {
    from_selected: 0,
    raw,
    at,
    isAtRest,
    stopAhead,
    moveTo,
    choose,
    takeInStops,
    follow,
    report
  }

  function raw(): number {
    return selected_stop.value + position.from_selected
  }

  function at(): number {
    const now = raw()
    const last = lastStop()
    const end = clamp(now, 0, last)
    const past = now - end

    return end + (past * GIVE_PAST_END) / (Math.abs(past) + GIVE_PAST_END)
  }

  function isAtRest(): boolean {
    return Math.abs(position.from_selected) < AT_REST_WITHIN
  }

  function stopAhead(): number {
    const now = raw()

    return position.from_selected < 0 ? Math.ceil(now) : Math.floor(now)
  }

  function moveTo(next: number) {
    position.from_selected = next - selected_stop.value
    report()
  }

  function choose(stop: number) {
    const now = raw()

    select(stop)
    moveTo(now)
  }

  function takeInStops() {
    selection.takeInStops()
    report()
  }

  function follow(onChange: () => void): () => void {
    followers.add(onChange)

    return () => followers.delete(onChange)
  }

  function report() {
    for (const onChange of followers) onChange()
  }

  return position
}
