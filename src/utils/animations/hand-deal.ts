import type { gsap } from 'gsap'
import { motionTransition, type Play } from '@/utils/motion/transition'
import { roundPathEnter, roundPathLeave } from './round-path-deal'
import { TILE_DROP_DURATION, handTilesEnter, handTilesLeave, type Tick } from './hand-tiles-deal'

export const RETURN_OVERLAP = TILE_DROP_DURATION / 2

type Instant = () => boolean

export type DealStage = {
  tick: Tick
  returning: () => void
}

type DealOptions = {
  instant: boolean
  tick?: Tick
}

type DealPlay = (el: HTMLElement, options: DealOptions) => gsap.core.Animation

export function handDealSwaps(instant: Instant, { tick, returning }: DealStage) {
  let grid_leave: gsap.core.Animation | null = null

  function returnDelay(): number {
    if (!grid_leave) return 0

    const remaining = grid_leave.duration() - grid_leave.time()

    return Math.max(0, remaining - RETURN_OVERLAP)
  }

  function leaveGrid(el: HTMLElement, options: DealOptions): gsap.core.Animation {
    grid_leave = handTilesLeave(el, options)

    return grid_leave
  }

  function enterPath(el: HTMLElement, options: DealOptions): gsap.core.Animation {
    const delay = returnDelay()

    return roundPathEnter(el, { ...options, delay, onStart: returning })
  }

  const path_enter = playing(enterPath, instant)
  const path_leave = playing(roundPathLeave, instant)
  const tiles_enter = playing(handTilesEnter, instant, tick)
  const tiles_leave = playing(leaveGrid, instant, tick)
  const path = motionTransition(path_enter, path_leave)
  const hand = motionTransition(tiles_enter, tiles_leave)

  return { path, hand }
}

function playing(play: DealPlay, instant: Instant, tick?: Tick): Play {
  return (el) => {
    const options = { instant: instant(), tick }

    return play(el, options)
  }
}
