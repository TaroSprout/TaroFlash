import type { gsap } from 'gsap'
import { motionTransition, type Play } from '@/utils/motion/transition'
import { roundPathEnter, roundPathLeave, type Reach } from './round-path-deal'
import { pouchListLeave } from './pouch-list'
import {
  TILE_DROP_DURATION,
  handTilesEnter,
  handTilesLeave,
  type HandTilesOptions,
  type Sight,
  type Tick
} from './hand-tiles-deal'

export const RETURN_OVERLAP = TILE_DROP_DURATION

type Instant = () => boolean

export type DealStage = {
  tick: Tick
  returning: () => void
  seen: Sight
  reach: Reach
  arrival?: () => Arrival
}

export type Arrival = { delay: number; stretch: number }

const ON_CUE: Arrival = { delay: 0, stretch: 1 }

type TileCues = {
  tick?: Tick
  seen?: Sight
}

type DealOptions = TileCues & {
  instant: boolean
}

type DealPlay = (el: HTMLElement, options: DealOptions) => gsap.core.Animation

export function handDealSwaps(
  instant: Instant,
  { tick, returning, seen, reach, arrival = () => ON_CUE }: DealStage
) {
  let grid_leave: gsap.core.Animation | null = null

  function returnDelay(): number {
    if (!grid_leave) return 0

    const remaining = grid_leave.duration() - grid_leave.time()

    return Math.max(0, remaining - RETURN_OVERLAP)
  }

  function leaveGrid(el: HTMLElement, options: DealOptions): gsap.core.Animation {
    grid_leave = handDealOut(el, options)

    return grid_leave
  }

  function leavePath(el: HTMLElement, { instant }: DealOptions): gsap.core.Animation {
    return roundPathLeave(el, { instant, reach })
  }

  function enterPath(el: HTMLElement, options: DealOptions): gsap.core.Animation {
    const { delay: held, stretch } = arrival()
    const delay = returnDelay() + held
    const outside = grid_leave ? undefined : reach

    return roundPathEnter(el, { ...options, delay, stretch, outside, onStart: returning })
  }

  const path_enter = playing(enterPath, instant)
  const path_leave = playing(leavePath, instant)
  const tiles_enter = playing(handTilesEnter, instant, { tick, seen })
  const tiles_leave = playing(leaveGrid, instant, { tick, seen })
  const path = motionTransition(path_enter, path_leave)
  const hand = motionTransition(tiles_enter, tiles_leave)

  return { path, hand }
}

export function handDealOut(el: HTMLElement, options: HandTilesOptions): gsap.core.Timeline {
  const pouch_leave = pouchListLeave(el, options)

  return handTilesLeave(el, options).add(pouch_leave, 0)
}

function playing(play: DealPlay, instant: Instant, cues: TileCues = {}): Play {
  return (el) => {
    const options = { ...cues, instant: instant() }

    return play(el, options)
  }
}
