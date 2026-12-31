import { gsap } from 'gsap'
import { clamp } from '@/utils/clamp'
import type { Track } from './track'

type Trailing = { track: Track; stop: number; onMove: () => void }

const MS_PER_SECOND = 1000
const FURTHEST_STOPS = 3
const LATE_SECONDS = 0.06
const LATE_STOPS = 0.1
const CAUGHT_UP_WITHIN = 1e-4

export function trailBehind({ track, stop, onMove }: Trailing) {
  let trailed = track.at()

  const unfollow = track.follow(wake)

  function wake() {
    trailed = keepClose(trailed)
    onMove()

    if (isCaughtUp()) gsap.ticker.remove(catchUp)
    else gsap.ticker.add(catchUp)
  }

  function catchUp(_time: number, passed_ms: number) {
    const target = track.at()
    const late_seconds = lateness() * LATE_SECONDS
    const left = late_seconds > 0 ? Math.exp(-passed_ms / MS_PER_SECOND / late_seconds) : 0

    trailed = target + (trailed - target) * left

    if (isCaughtUp()) rest()

    onMove()
  }

  function rest() {
    trailed = track.at()
    gsap.ticker.remove(catchUp)
  }

  function keepClose(at: number): number {
    const target = track.at()
    const room = lateness() * LATE_STOPS

    return clamp(at, target - room, target + room)
  }

  function lateness(): number {
    const away = Math.abs(stop - track.at())
    const stops_away = Math.min(away, FURTHEST_STOPS)

    return (track.lag?.() ?? 0) * stops_away
  }

  function isCaughtUp(): boolean {
    return Math.abs(trailed - track.at()) < CAUGHT_UP_WITHIN
  }

  function stopTrailing() {
    unfollow()
    gsap.ticker.remove(catchUp)
  }

  return { at: () => trailed, stop: stopTrailing }
}
