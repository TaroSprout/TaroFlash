import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import type { Play } from '@/utils/motion/transition'

export type AwardStack = {
  count: number
  peek: number
  stage: number
}

export type AwardPose = {
  y: number
  scale: number
}

gsap.registerPlugin(CustomEase)

const DEAL_STAGGER = 0.48
const SETTLE_DURATION = 0.6
const SETTLE_FADE = 0.3
const DEAL_SETTLE_DURATION = 0.384
const DEAL_SETTLE_FADE = 0.192
const CASH_DROP = 0.2
const CASH_STAGGER = 0.02
const STACK_SHRINK = 0.06
const OFFSTAGE_GAP = 40
const STACK_RISE = 0.55
const STACK_DEAL_OFFSET = 49
const LIFT_DURATION = 0.15
const SWAP_DURATION = 0.36
const PEEK_DURATION = 0.25
const PEEK_SHIFT = 8
const LIFT_SHIFT = 0.62
const LIFT_TILT = 6
const TILT_RANGE = 24
const TILT_PERSPECTIVE = 900
const TILT_FOLLOW = 0.06
const TILT_SETTLE = 0.5
const FOOTER_HIDDEN = { y: 16, opacity: 0, visibility: 'hidden' }

export const SETTLE_EASE = CustomEase.create('payout-award-settle', '0.2,0.9,0.25,1.05')
const LIFT_EASE = CustomEase.create('payout-award-lift', '0.3,0.7,0.4,1')
const DROP_EASE = CustomEase.create('payout-award-drop', '0.4,0,1,1')
export const FADE_EASE = CustomEase.create('payout-award-fade', '0.25,0.1,0.25,1')

export function stackScale(depth: number): number {
  return 1 - depth * STACK_SHRINK
}

export function restingDepth(index: number, count: number): number {
  return count - 1 - index
}

function arrivalAt(index: number): number {
  return index * DEAL_STAGGER
}

function placeAt(rest_depth: number, depth: number, peek: number) {
  const y = (rest_depth - depth) * peek
  const scale = stackScale(depth) / stackScale(rest_depth)

  return { y, scale }
}

export function stackPose(index: number, depth: number, { count, peek }: AwardStack): AwardPose {
  const rest_depth = restingDepth(index, count)

  return placeAt(rest_depth, depth, peek)
}

function settleTo(pose: AwardPose, duration: number): Play {
  const upright = { ...pose, x: 0, rotation: 0 }

  return easeTo(upright, duration)
}

function easeTo(vars: gsap.TweenVars, duration: number): Play {
  return (el) => {
    const to: gsap.TweenVars = {
      ...vars,
      duration,
      ease: SETTLE_EASE,
      overwrite: 'auto'
    }

    return gsap.to(el, to)
  }
}

function addArrival(
  timeline: gsap.core.Timeline,
  el: gsap.TweenTarget,
  front: { y: number; scale: number },
  stage: number,
  arrive_at: number
) {
  const slide_from = { y: front.y + stage + OFFSTAGE_GAP, scale: front.scale }
  const slide_to = { ...front, duration: DEAL_SETTLE_DURATION, ease: SETTLE_EASE }
  const fade_from = { opacity: 0 }
  const fade_to = { opacity: 1, duration: DEAL_SETTLE_FADE, ease: FADE_EASE }

  timeline.fromTo(el, slide_from, slide_to, arrive_at)
  timeline.fromTo(el, fade_from, fade_to, arrive_at)
}

export function dealAward(index: number, stack: AwardStack, onAppear?: () => void): Play {
  const front = stackPose(index, 0, stack)

  return (el) => {
    const timeline = gsap.timeline()
    const arrive_at = arrivalAt(index)

    addArrival(timeline, el, front, stack.stage, arrive_at)
    if (onAppear) timeline.call(onAppear, undefined, arrive_at)

    return timeline
  }
}

export function pushBackAward(pose: AwardPose): Play {
  return settleTo(pose, DEAL_SETTLE_DURATION)
}

export function swapAward(pose: AwardPose): Play {
  return settleTo(pose, SWAP_DURATION)
}

export function peekPose({ y, scale }: AwardPose): AwardPose {
  return { y: y - PEEK_SHIFT, scale }
}

export function peekAward(pose: AwardPose): Play {
  return easeTo(pose, PEEK_DURATION)
}

export function liftAward(width: number): Play {
  return (el) => {
    const to = {
      x: width * LIFT_SHIFT,
      rotation: LIFT_TILT,
      duration: LIFT_DURATION,
      ease: LIFT_EASE
    }

    return gsap.to(el, to)
  }
}

export function tiltAward(el: HTMLElement, x: number, y: number) {
  const to = {
    rotationX: (0.5 - y) * TILT_RANGE,
    rotationY: (x - 0.5) * TILT_RANGE,
    transformPerspective: TILT_PERSPECTIVE,
    duration: TILT_FOLLOW,
    ease: 'none',
    overwrite: 'auto' as const
  }

  return gsap.to(el, to)
}

export function untiltAward(el: HTMLElement) {
  const to = {
    rotationX: 0,
    rotationY: 0,
    duration: TILT_SETTLE,
    ease: 'out',
    overwrite: 'auto' as const,
    clearProps: 'transform'
  }

  return gsap.to(el, to)
}

export function placeAward(el: HTMLElement, pose: AwardPose) {
  gsap.set(el, { ...pose, x: 0, rotation: 0, opacity: 1 })
}

export function releaseAward(el: HTMLElement, pose: AwardPose) {
  if (pose.y !== 0 || pose.scale !== 1 || gsap.isTweening(el)) return

  gsap.set(el, { clearProps: 'transform' })
}

export function cashAward(index: number, depth: number, { count, peek, stage }: AwardStack): Play {
  const rest_depth = restingDepth(index, count)
  const offset = depth * CASH_STAGGER

  return (el) => {
    const y = rest_depth * peek + stage + OFFSTAGE_GAP
    const to = { y, duration: CASH_DROP, delay: offset, ease: DROP_EASE }

    return gsap.to(el, to)
  }
}

export function lowerStack(el: HTMLElement) {
  gsap.set(el, { y: STACK_DEAL_OFFSET })
}

export const riseStack: Play = (el) => {
  const to = { y: 0, duration: STACK_RISE, ease: SETTLE_EASE, clearProps: 'transform,opacity' }

  return gsap.to(el, to)
}

export function hideFooter(el: HTMLElement) {
  gsap.set(el, FOOTER_HIDDEN)
}

export function revealFooter(onEnter?: () => void): Play {
  return (el) => {
    const timeline = gsap.timeline()
    const slide = { y: 0, duration: SETTLE_DURATION, ease: SETTLE_EASE }
    const fade = { opacity: 1, duration: SETTLE_FADE, ease: FADE_EASE }

    timeline.set(el, { visibility: 'visible' }, 0)
    timeline.to(el, slide, 0)
    timeline.to(el, fade, 0)
    if (onEnter) timeline.call(onEnter, undefined, 0)
    timeline.set(el, { clearProps: 'transform,opacity' })

    return timeline
  }
}
