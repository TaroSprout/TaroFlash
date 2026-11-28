import { gsap } from 'gsap'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { wallSeconds } from '@/utils/motion/wall-clock'
import { tweenFromUnlessMoving } from './take-over'

const ENTER_SETTLE_DELAY = 0.033 // two-frame hold at 60fps so the surface mounts and lays out before the enter tween starts

const DIALOG_RISE = '200px' // structural geometry, not a vocabulary travel token
const SHEET_TRAVEL = '100%' // structural geometry, not a vocabulary travel token
const POPUP_SCALE = 0.8 // structural geometry, not a vocabulary travel token

export type OverlayMotion = 'rise' | 'pop'

type Pose = gsap.TweenVars

const SETTLED: gsap.TweenVars = { clearProps: 'transform,opacity' }

function enter(el: HTMLElement, from: Pose, to: Pose, duration: number, ease: string) {
  const delay = wallSeconds(ENTER_SETTLE_DELAY)

  return tweenFromUnlessMoving(el, from, { ...to, ...SETTLED, duration, ease, delay })
}

function leave(el: HTMLElement, to: Pose) {
  return gsap.to(el, { ...to, duration: DURATIONS[200].s, ease: 'out-strong', overwrite: 'auto' })
}

export function playEnter(el: HTMLElement, kind: OverlayMotion, is_sheet: boolean) {
  if (kind === 'pop') {
    const from = { scale: POPUP_SCALE, opacity: 0 }

    return enter(el, from, { scale: 1, opacity: 1 }, DURATIONS[100].s, 'spring')
  }

  if (is_sheet)
    return enter(
      el,
      { translateY: SHEET_TRAVEL },
      { translateY: 0 },
      DURATIONS[200].s,
      'out-strong'
    )

  const from = { translateY: DIALOG_RISE, opacity: 0 }

  return enter(el, from, { translateY: 0, opacity: 1 }, DURATIONS[200].s, 'out-strong')
}

export function playLeave(el: HTMLElement, kind: OverlayMotion, is_sheet: boolean) {
  if (kind === 'pop') return leave(el, { scale: POPUP_SCALE, opacity: 0 })
  if (is_sheet) return leave(el, { translateY: SHEET_TRAVEL })

  return leave(el, { translateY: DIALOG_RISE, opacity: 0 })
}
