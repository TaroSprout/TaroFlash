import { gsap } from 'gsap'
import { motionTransition, type Play } from '@/utils/motion/transition'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { pinOutOfFlow } from './pin-out-of-flow'
import { tweenFromUnlessMoving } from './take-over'

const FADE = DURATIONS[200].s

const toolbarEnterMotion: Play = (el) =>
  tweenFromUnlessMoving(
    el,
    { opacity: 0 },
    { opacity: 1, duration: FADE, ease: 'out', clearProps: 'transform,opacity' }
  )

// Pins the leaving variant out of flow so the incoming one can claim its layout
// slot without a jump, then crossfades it out.
const toolbarLeaveMotion: Play = (el) => {
  pinOutOfFlow(el, { freeze: true })

  return gsap.to(el, { opacity: 0, duration: FADE, ease: 'out' })
}

/** Crossfades one toolbar variant out as its replacement fades in. */
export const toolbarSwap = motionTransition(toolbarEnterMotion, toolbarLeaveMotion)
