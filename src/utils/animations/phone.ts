import { gsap } from 'gsap'
import { doneWhenSettled } from '@/utils/motion/interrupt'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { tweenFromUnlessMoving } from './take-over'

const TRANSLATE_AMOUNT = 100

const SLIDE = { duration: DURATIONS[100].s, ease: 'out-strong' }

function slideIn(el: HTMLElement, from_y: number) {
  return tweenFromUnlessMoving(
    el,
    { translateY: from_y, opacity: 0 },
    { translateY: 0, opacity: 1, ...SLIDE, clearProps: 'transform,opacity' }
  )
}

function slideOut(el: HTMLElement, to_y: number) {
  return gsap.to(el, { translateY: to_y, opacity: 0, ...SLIDE, overwrite: 'auto' })
}

function blurIn(el: HTMLElement) {
  el.dataset.phoneBlur = 'true'

  // Don't collapse to one frame — it only paints the hold, leaving no state to transition away from.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.dataset.phoneBlur = 'false'
    })
  })
}

function blurOut(el: HTMLElement) {
  el.dataset.phoneBlur = 'true'
}

export function slideDownBlurIn(el: Element, done: () => void) {
  blurIn(el as HTMLElement)
  const slide = slideIn(el as HTMLElement, -TRANSLATE_AMOUNT)

  doneWhenSettled(slide, done)
}

export function slideUpBlurOut(el: Element, done: () => void) {
  blurOut(el as HTMLElement)
  const slide = slideOut(el as HTMLElement, -TRANSLATE_AMOUNT)

  doneWhenSettled(slide, done)
}

export function slideUpBlurIn(el: Element, done: () => void) {
  blurIn(el as HTMLElement)
  const slide = slideIn(el as HTMLElement, TRANSLATE_AMOUNT)

  doneWhenSettled(slide, done)
}

export function slideDownBlurOut(el: Element, done: () => void) {
  blurOut(el as HTMLElement)
  const slide = slideOut(el as HTMLElement, TRANSLATE_AMOUNT)

  doneWhenSettled(slide, done)
}
