import { gsap } from 'gsap'
import { wallSeconds } from '@/utils/motion/wall-clock'
export const CARD_FLING_DURATION = 0.25
export const AWARD_FLY_DURATION = 0.5
export const CARD_HOLD_DURATION = 0.3
export const CARD_SNAP_BACK_DURATION = 0.15

type HoldThenFlingUpOptions = {
  reduced: boolean
  onExitStart: (seconds: number) => void
}

export function holdThenFlingUp(
  el: HTMLElement,
  { reduced, onExitStart }: HoldThenFlingUpOptions
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  const hold = wallSeconds(CARD_HOLD_DURATION)

  timeline.to(el, { duration: hold })

  if (reduced) {
    timeline.call(onExitStart, [0])
    return timeline
  }

  const seconds = AWARD_FLY_DURATION / gsap.globalTimeline.timeScale()

  timeline.call(onExitStart, [seconds])
  timeline.to(el, { yPercent: -100, y: '-100vh', duration: AWARD_FLY_DURATION, ease: 'out' })

  return timeline
}

export function flingCardAway(
  el: HTMLElement,
  direction: number,
  distance: number,
  onLanded: () => void
): void {
  el.style.transition = `transform ${CARD_FLING_DURATION}s ease-out`
  el.style.transform = `translateX(${direction * distance}px) rotate(${direction * 45}deg)`

  onTransitionSettled(el, onLanded)
}

export function snapCardBack(el: HTMLElement, onRested: () => void): void {
  el.style.transition = `transform ${CARD_SNAP_BACK_DURATION}s ease-out`
  el.style.transform = ''

  el.addEventListener('transitionend', onRested, { once: true })
}

function onTransitionSettled(el: HTMLElement, onSettled: () => void): void {
  const settle = (event: Event) => {
    if (event.target !== el || isStillMoving(el)) return

    el.removeEventListener('transitionend', settle)
    el.removeEventListener('transitioncancel', settle)
    onSettled()
  }

  el.addEventListener('transitionend', settle)
  el.addEventListener('transitioncancel', settle)
}

function isStillMoving(el: HTMLElement): boolean {
  const running = el.getAnimations?.() ?? []

  return running.some((animation) => animation.playState === 'running')
}
