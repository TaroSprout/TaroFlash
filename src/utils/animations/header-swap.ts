import { gsap } from 'gsap'
import { motionTransition } from '@/utils/motion/transition'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { tweenFromUnlessMoving } from './take-over'

const FADE_DURATION = DURATIONS[200].s

export type HeaderSwapOptions = {
  fades: () => boolean
  instant: () => boolean
}

type Done = () => void

export function headerSwap({ fades, instant }: HeaderSwapOptions) {
  const fade = motionTransition(fadeIn, fadeOut)

  function fadeIn(el: HTMLElement): gsap.core.Tween {
    const duration = instant() ? 0 : FADE_DURATION

    return tweenFromUnlessMoving(
      el,
      { opacity: 0 },
      { opacity: 1, duration, ease: 'out', clearProps: 'opacity' }
    )
  }

  function fadeOut(el: HTMLElement): gsap.core.Tween {
    const duration = instant() ? 0 : FADE_DURATION

    return gsap.to(el, { opacity: 0, duration, ease: 'out' })
  }

  function onEnter(el: Element, done: Done) {
    if (!fades() || !besideLeaving(el)) return done()

    fade.onEnter(el, done)
  }

  function onLeave(el: Element, done: Done) {
    if (!fades()) return done()

    fade.onLeave(el, done)
  }

  return { onEnter, onLeave }
}

function besideLeaving(el: Element): boolean {
  return (el.parentElement?.childElementCount ?? 0) > 1
}
