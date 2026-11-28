import { gsap } from 'gsap'
import { doneWhenSettled } from '@/utils/motion/interrupt'
import { pinOutOfFlow } from './pin-out-of-flow'
import type { Play } from '@/utils/motion/transition'

const DURATION = 0.25
// Keep both panes on one easing and duration — any difference and they drift
// apart instead of reading as one strip being pushed across.
const EASE = 'power2.inOut'

export type SlideDirection = 'forward' | 'back'

/**
 * Swaps a card's whole face by pushing the new one in against the old.
 *
 * Wire the motions on a single-child `<Transition :css="false">` inside a
 * `relative`, `overflow-hidden` parent. Use `back` for anything that undoes a
 * `forward` — the reversed direction is what makes cancelling read as going back
 * rather than as another step onward.
 */
export function cardSlideEnter(direction: SlideDirection): Play {
  const from = direction === 'forward' ? 100 : -100
  const to = { xPercent: 0, duration: DURATION, ease: EASE, clearProps: 'transform,opacity' }

  return (el) => gsap.fromTo(el, { xPercent: from }, to)
}

export function cardSlideLeave(direction: SlideDirection): Play {
  const to = direction === 'forward' ? -100 : 100

  return (el) => {
    pinOutOfFlow(el)

    return gsap.to(el, { xPercent: to, duration: DURATION, ease: EASE })
  }
}

export function slideCardIn(direction: SlideDirection, el: Element, done: () => void) {
  const slide = cardSlideEnter(direction)(el as HTMLElement)

  doneWhenSettled(slide, done)
}

export function slideCardOut(direction: SlideDirection, el: Element, done: () => void) {
  const slide = cardSlideLeave(direction)(el as HTMLElement)

  doneWhenSettled(slide, done)
}
