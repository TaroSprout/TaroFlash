import { dockSlideIn, dockSlideOut } from '@/utils/animations/dock-slide'

export const ANCHORED_SHEET_CLASS =
  'pointer-events-none absolute inset-x-0 bottom-0 flex justify-center'

export function sheetEnter(el: Element, done: () => void) {
  dockSlideIn(el, done)
}

export function sheetLeave(el: Element, done: () => void) {
  dockSlideOut(el, done)
}
