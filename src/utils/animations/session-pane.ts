import { gsap } from 'gsap'
import { pinOutOfFlow } from './pin-out-of-flow'
import type { Play } from '@/utils/motion/transition'
import { wallSeconds } from '@/utils/motion/wall-clock'

const ENTER_DURATION = 0.15
const ENTER_DELAY = 0.15
const LEAVE_DURATION = 0.1
const ENTER_EASE = 'back.out(1.6)'

type SessionPaneEnterOptions = {
  // No delay — this is for panes the member can go back from, like settings,
  // where a beat of blank reads as a stutter rather than a flourish.
  instant?: boolean
  onStart?: () => void
}

/** Pops the summary in over the finished flashcard pane. */
export function sessionPaneEnter({ instant = false, onStart }: SessionPaneEnterOptions = {}): Play {
  const to = {
    scale: 1,
    opacity: 1,
    duration: ENTER_DURATION,
    delay: instant ? 0 : wallSeconds(ENTER_DELAY),
    ease: ENTER_EASE,
    clearProps: 'transform,opacity',
    onStart
  }

  return (el) => gsap.fromTo(el, { scale: 0.9, opacity: 0 }, to)
}

/**
 * Fades the finished flashcard pane out from under the summary.
 *
 * Locks its measured height in pixels first: a header or footer row that changes
 * shape mid-swap would otherwise re-resolve `h-full` against the new layout and
 * shove the pane while it's still fading.
 */
export const sessionPaneLeave: Play = (el) => {
  pinOutOfFlow(el, { lockHeight: true })

  return gsap.to(el, { opacity: 0, duration: LEAVE_DURATION })
}
