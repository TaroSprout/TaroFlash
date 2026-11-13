import { defineMotion } from '@/utils/motion/driver'
import type { MotionHandle } from '@/utils/motion/types'

const ENTER_SETTLE_DELAY = 0.033 // two-frame hold at 60fps so the surface mounts and lays out before the enter tween starts

const DIALOG_RISE = '200px' // structural geometry, not a vocabulary travel token
const SHEET_TRAVEL = '100%' // structural geometry, not a vocabulary travel token
const POPUP_SCALE = 0.8 // structural geometry, not a vocabulary travel token

export type OverlayMotion = 'rise' | 'pop'

const dialogEnterMotion = defineMotion({
  from: { translateY: DIALOG_RISE, opacity: 0 },
  to: { translateY: 0, opacity: 1 },
  duration: 200,
  ease: 'out-strong',
  delay: ENTER_SETTLE_DELAY,
  clearOnComplete: true
})

const dialogLeaveMotion = defineMotion({
  to: { translateY: DIALOG_RISE, opacity: 0 },
  duration: 200,
  ease: 'out-strong',
  interrupt: 'snap-complete'
})

const sheetEnterMotion = defineMotion({
  from: { translateY: SHEET_TRAVEL },
  to: { translateY: 0 },
  duration: 200,
  ease: 'out-strong',
  delay: ENTER_SETTLE_DELAY,
  clearOnComplete: true
})

const sheetLeaveMotion = defineMotion({
  to: { translateY: SHEET_TRAVEL },
  duration: 200,
  ease: 'out-strong',
  interrupt: 'snap-complete'
})

const popupEnterMotion = defineMotion({
  from: { scale: POPUP_SCALE, opacity: 0 },
  to: { scale: 1, opacity: 1 },
  duration: 100,
  ease: 'spring',
  delay: ENTER_SETTLE_DELAY,
  clearOnComplete: true
})

const popupLeaveMotion = defineMotion({
  to: { scale: POPUP_SCALE, opacity: 0 },
  duration: 200,
  ease: 'out-strong',
  interrupt: 'snap-complete'
})

export function playEnter(el: HTMLElement, kind: OverlayMotion, is_sheet: boolean): MotionHandle {
  if (kind === 'pop') return popupEnterMotion(el)
  if (is_sheet) return sheetEnterMotion(el)

  return dialogEnterMotion(el)
}

export function playLeave(el: HTMLElement, kind: OverlayMotion, is_sheet: boolean): MotionHandle {
  if (kind === 'pop') return popupLeaveMotion(el)
  if (is_sheet) return sheetLeaveMotion(el)

  return dialogLeaveMotion(el)
}
