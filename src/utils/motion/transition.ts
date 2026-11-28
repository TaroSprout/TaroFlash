import type { gsap } from 'gsap'
import { doneWhenSettled, handBack } from './interrupt'

export type Play = (el: HTMLElement) => gsap.core.Animation

export function motionTransition(enter: Play, leave: Play) {
  const running = new WeakMap<Element, gsap.core.Animation>()

  function drive(el: Element, play: Play, done: () => void) {
    const previous = running.get(el)
    if (previous) handBack(previous, el)

    const animation = play(el as HTMLElement)
    running.set(el, animation)

    doneWhenSettled(animation, done)
  }

  function onEnter(el: Element, done: () => void) {
    drive(el, enter, done)
  }

  function onLeave(el: Element, done: () => void) {
    drive(el, leave, done)
  }

  return { onEnter, onLeave }
}
