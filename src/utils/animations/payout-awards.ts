import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { motion } from '@/utils/motion/driver'
import type { Motion } from '@/utils/motion/types'

gsap.registerPlugin(CustomEase)

const DEAL_HOLD = 0.68
const DEAL_STAGGER = 0.536
const SETTLE_DURATION = 0.6
const SETTLE_FADE = 0.3
const DEAL_SETTLE_DURATION = 0.48
const DEAL_SETTLE_FADE = 0.24
const CASH_DROP = 0.352
const CASH_FADE = 0.224
const CASH_FADE_DELAY = 0.128
const CASH_STAGGER = 0.032
const CASH_HOLD = 0.416
const STACK_SHRINK = 0.06
const OFFSTAGE_GAP = 40
const STACK_RISE = 0.55
const STACK_DEAL_OFFSET = 49
const FOOTER_DEAL_OFFSET = 16

const SETTLE_EASE = CustomEase.create('payout-award-settle', '0.2,0.9,0.25,1.05')
const DROP_EASE = CustomEase.create('payout-award-drop', '0.55,0,0.85,0.1')
const FADE_EASE = CustomEase.create('payout-award-fade', '0.25,0.1,0.25,1')
const FADE_IN_EASE = CustomEase.create('payout-award-fade-in', '0.42,0,1,1')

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

export function dealAward(index: number, { count, peek, stage }: AwardStack): Motion {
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
    tl.to(el, { opacity: 0, duration: CASH_FADE, ease: FADE_IN_EASE }, CASH_FADE_DELAY + offset)
    tl.call(() => undefined, undefined, CASH_HOLD)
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
  gsap.set(el, { y: FOOTER_DEAL_OFFSET, opacity: 0, visibility: 'hidden' })
}

export const revealFooter: Motion = motion(
  (el, { tl }) => {
    tl.set(el, { visibility: 'visible' }, 0)
    tl.to(el, { y: 0, duration: SETTLE_DURATION, ease: SETTLE_EASE }, 0)
    tl.to(el, { opacity: 1, duration: SETTLE_FADE, ease: FADE_EASE }, 0)
  },
  { clearOnComplete: true }
)
