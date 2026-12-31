import { clamp } from '@/utils/clamp'

const GIVE_PAST_END = 0.5

export type TrackPosition = ReturnType<typeof trackPosition>

export function trackPosition(first: number, lastStop: () => number) {
  const followers = new Set<() => void>()
  const position = { raw: first, at, moveTo, follow, report }

  function at(): number {
    const last = lastStop()
    const end = clamp(position.raw, 0, last)
    const past = position.raw - end

    return end + (past * GIVE_PAST_END) / (Math.abs(past) + GIVE_PAST_END)
  }

  function moveTo(raw: number) {
    position.raw = raw
    report()
  }

  function follow(onMove: () => void): () => void {
    followers.add(onMove)

    return () => followers.delete(onMove)
  }

  function report() {
    for (const onMove of followers) onMove()
  }

  return position
}
