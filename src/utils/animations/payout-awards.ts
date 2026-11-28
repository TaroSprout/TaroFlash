import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { motion } from '@/utils/motion/driver'
import type { Motion } from '@/utils/motion/types'

gsap.registerPlugin(CustomEase)

const DEAL_HOLD = 0.544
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
const LIFT_DURATION = 0.23
const LIFT_SHIFT = 0.62
const LIFT_TILT = 6
const FOOTER_HIDDEN = { y: 16, opacity: 0, visibility: 'hidden' }

const SETTLE_EASE = CustomEase.create('payout-award-settle', '0.2,0.9,0.25,1.05')
const LIFT_EASE = CustomEase.create('payout-award-lift', '0.3,0.7,0.4,1')
const DROP_EASE = CustomEase.create('payout-award-drop', '0.4,0,1,1')
const FADE_EASE = CustomEase.create('payout-award-fade', '0.25,0.1,0.25,1')

export type AwardStack = {
  count: number
  peek: number
  stage: number
}

export type AwardPose = {
  y: number
  scale: number
}

export function stackScale(depth: number): number {
  return 1 - depth * STACK_SHRINK
}

export function restingDepth(index: number, count: number): number {
  return count - 1 - index
}

function arrivalAt(index: number): number {
  return DEAL_HOLD + index * DEAL_STAGGER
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

function settleTo(pose: AwardPose, duration: number): Motion {
  return motion((el, { tl }) => {
    const to: gsap.TweenVars = {
      ...pose,
      x: 0,
      rotation: 0,
      duration,
      ease: SETTLE_EASE,
      overwrite: 'auto'
    }

    tl.to(el, to, 0)
  })
}

function addArrival(
  tl: gsap.core.Timeline,
  el: gsap.TweenTarget,
  front: { y: number; scale: number },
  stage: number,
  arrive_at: number
) {
  const slide_from = { y: front.y + stage + OFFSTAGE_GAP, scale: front.scale }
  const slide_to = { ...front, duration: DEAL_SETTLE_DURATION, ease: SETTLE_EASE }
  const fade_from = { opacity: 0 }
  const fade_to = { opacity: 1, duration: DEAL_SETTLE_FADE, ease: FADE_EASE }

  tl.fromTo(el, slide_from, slide_to, arrive_at)
  tl.fromTo(el, fade_from, fade_to, arrive_at)
}

export function dealAward(index: number, stack: AwardStack, onAppear?: () => void): Motion {
  const front = stackPose(index, 0, stack)
  const arrive_at = arrivalAt(index)

  return motion((el, ctx) => {
    addArrival(ctx.tl, el, front, stack.stage, arrive_at)
    if (onAppear) ctx.tl.call(onAppear, undefined, arrive_at)
  })
}

export function pushBackAward(pose: AwardPose): Motion {
  return settleTo(pose, DEAL_SETTLE_DURATION)
}

export function swapAward(pose: AwardPose): Motion {
  return settleTo(pose, SETTLE_DURATION)
}

export function liftAward(width: number): Motion {
  return motion((el, { tl }) => {
    tl.to(el, {
      x: width * LIFT_SHIFT,
      rotation: LIFT_TILT,
      duration: LIFT_DURATION,
      ease: LIFT_EASE
    })
  })
}

export function placeAward(el: HTMLElement, pose: AwardPose) {
  gsap.set(el, { ...pose, x: 0, rotation: 0, opacity: 1 })
}

export function releaseAward(el: HTMLElement, pose: AwardPose) {
  if (pose.y !== 0 || pose.scale !== 1 || gsap.isTweening(el)) return

  gsap.set(el, { clearProps: 'transform' })
}

export function cashAward(
  index: number,
  depth: number,
  { count, peek, stage }: AwardStack
): Motion {
  const rest_depth = restingDepth(index, count)
  const offset = depth * CASH_STAGGER

  return motion((el, { tl }) => {
    tl.to(
      el,
      { y: rest_depth * peek + stage + OFFSTAGE_GAP, duration: CASH_DROP, ease: DROP_EASE },
      offset
    )
  })
}

export function lowerStack(el: HTMLElement) {
  gsap.set(el, { y: STACK_DEAL_OFFSET })
}

export const riseStack: Motion = motion(
  (el, { tl }) => {
    tl.to(el, { y: 0, duration: STACK_RISE, ease: SETTLE_EASE })
  },
  { clearOnComplete: true }
)

export function hideFooter(el: HTMLElement) {
  gsap.set(el, FOOTER_HIDDEN)
}

export const revealFooter: Motion = motion(
  (el, { tl }) => {
    tl.set(el, { visibility: 'visible' }, 0)
    tl.to(el, { y: 0, duration: SETTLE_DURATION, ease: SETTLE_EASE }, 0)
    tl.to(el, { opacity: 1, duration: SETTLE_FADE, ease: FADE_EASE }, 0)
  },
  { clearOnComplete: true }
)
