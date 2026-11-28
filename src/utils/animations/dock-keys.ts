import { gsap } from 'gsap'
import { doneWhenSettled } from '@/utils/motion/interrupt'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { pinOutOfFlow } from './pin-out-of-flow'
import { tweenFromUnlessMoving } from './take-over'

const FADE = DURATIONS[150].s

export function dockKeyFadeIn(el: Element, done: () => void) {
  const fade = tweenFromUnlessMoving(
    el as HTMLElement,
    { opacity: 0 },
    { opacity: 1, duration: FADE, ease: 'out', clearProps: 'transform,opacity' }
  )

  doneWhenSettled(fade, done)
}

export function dockKeyFadeOut(el: Element, done: () => void) {
  ;(el as HTMLElement).inert = true
  pinOutOfFlow(el as HTMLElement, { freeze: true })

  const fade = gsap.to(el, { opacity: 0, duration: FADE, ease: 'in', overwrite: 'auto' })

  doneWhenSettled(fade, done)
}
