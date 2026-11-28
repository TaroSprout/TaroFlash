import { gsap } from 'gsap'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'
import type { Ref } from 'vue'
import type { Play } from '@/utils/motion/transition'
import type { Drive } from '@/utils/motion/types'

const ENTER_DURATION = DURATIONS[200].s
const LEAVE_DURATION = DURATIONS[150].s
const SLIDE = TRAVEL[48]

type Direction = Ref<'forward' | 'back'>
type Wrapper = Ref<HTMLElement | null>

/**
 * Slides a tab in or out, the way drilling into a menu and backing out of it
 * should feel on a narrow screen. Pass the same `direction` ref to both motions —
 * the enter reads the value as it was before the leave began.
 *
 * @param wrapper - Resized alongside the slide for the sheet layout, where the
 *   panel itself grows and shrinks with its content.
 */
export function tabSlideLeave(direction: Direction, wrapper: Wrapper): Play {
  return (el) => {
    const box = wrapper.value
    // Freeze the panel's height so it can't collapse before the entering page resizes.
    if (box) box.style.height = `${box.offsetHeight}px`

    if (direction.value === 'back') {
      return gsap.to(el, { x: SLIDE, opacity: 0, duration: LEAVE_DURATION, ease: 'in' })
    }

    return gsap.to(el, { opacity: 0, duration: LEAVE_DURATION })
  }
}

export function tabSlideEnter(direction: Direction, wrapper: Wrapper, driveHeight: Drive): Play {
  const settle = { clearProps: 'transform,opacity' }

  return (el) => {
    if (wrapper.value) {
      driveHeight(el.scrollHeight, { duration: ENTER_DURATION, ease: 'out', handBack: true })
    }

    if (direction.value === 'forward') {
      const to = { x: 0, opacity: 1, duration: ENTER_DURATION, ease: 'out', ...settle }

      return gsap.fromTo(el, { x: SLIDE, opacity: 0 }, to)
    }

    return gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: ENTER_DURATION, ...settle })
  }
}
