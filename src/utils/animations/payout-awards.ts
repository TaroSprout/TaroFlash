import { defineMotion } from '@/utils/motion/driver'
import type { Motion } from '@/utils/motion/types'

const SCORE_HOLD = 0.6
const DEAL_STAGGER = 0.2
const DEAL_RISE = 16
const CASH_LIFT = -16

/**
 * Deals an award card onto the payout screen after the score has been read.
 *
 * `index` staggers the cards in the order they stack, and the first one waits
 * out the score hold. Leaves the inline opacity in place so the card rests
 * visible without a class having to take over.
 */
export function dealAward(index: number): Motion {
  return defineMotion({
    from: { opacity: 0, y: DEAL_RISE },
    to: { opacity: 1, y: 0 },
    duration: 300,
    ease: 'out',
    delay: SCORE_HOLD + index * DEAL_STAGGER
  })
}

export const cashAward: Motion = defineMotion({
  to: { opacity: 0, y: CASH_LIFT },
  duration: 300,
  ease: 'in'
})
