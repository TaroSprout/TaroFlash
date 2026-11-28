import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { motion } from '@/utils/motion/driver'
import type { Motion } from '@/utils/motion/types'

gsap.registerPlugin(CustomEase)

const DEAL_HOLD = 0.544
const DEAL_STAGGER = 0.429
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
const FOOTER_HIDDEN = { y: 16, opacity: 0, visibility: 'hidden' }

const SETTLE_EASE = CustomEase.create('payout-award-settle', '0.2,0.9,0.25,1.05')
const DROP_EASE = CustomEase.create('payout-award-drop', '0.4,0,1,1')
const FADE_EASE = CustomEase.create('payout-award-fade', '0.25,0.1,0.25,1')

export type AwardStack = {
  count: number
  peek: number
  stage: number
}

export function stackScale(depth: number): number {
  return 1 - depth * STACK_SHRINK
}

export function restingDepth(index: number, count: number): number {
  return count - 1 - index
}

export function dealAward(
  index: number,
  { count, peek, stage }: AwardStack,
  onLand?: () => void
): Motion {
  const rest_depth = restingDepth(index, count)
  const rest_scale = stackScale(rest_depth)
  const arrive_at = DEAL_HOLD + index * DEAL_STAGGER

  function placeAt(depth: number) {
    return { y: (rest_depth - depth) * peek, scale: stackScale(depth) / rest_scale }
  }

  return motion(
    (el, ctx) => {
      const { tl } = ctx
      const front = placeAt(0)

      tl.fromTo(
        el,
        { y: front.y + stage + OFFSTAGE_GAP, scale: front.scale },
        { ...front, duration: DEAL_SETTLE_DURATION, ease: SETTLE_EASE },
        arrive_at
      )
      tl.fromTo(
        el,
        { opacity: 0 },
        { opacity: 1, duration: DEAL_SETTLE_FADE, ease: FADE_EASE },
        arrive_at
      )
      ctx.mark('arrive', arrive_at)
      if (onLand) tl.call(onLand, undefined, arrive_at + DEAL_SETTLE_DURATION)

      for (let later = index + 1; later < count; later++) {
        const push_at = DEAL_HOLD + later * DEAL_STAGGER
        const pushed = placeAt(later - index)

        tl.to(el, { ...pushed, duration: DEAL_SETTLE_DURATION, ease: SETTLE_EASE }, push_at)
      }
    },
    { clearOnComplete: true }
  )
}

export function cashAward(index: number, { count, peek, stage }: AwardStack): Motion {
  const rest_depth = restingDepth(index, count)
  const offset = rest_depth * CASH_STAGGER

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
