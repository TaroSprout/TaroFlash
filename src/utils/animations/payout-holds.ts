import { gsap } from 'gsap'
import { onWallClock } from '@/utils/motion/wall-clock'

export const PAYOUT_HOLDS = {
  before_sweep: 0.15,
  before_rows: 0.2,
  before_loot: 0.15,
  before_footer: 0.25
} as const

export function holdPayout(seconds: number): gsap.core.Tween {
  const hold = gsap.delayedCall(seconds, () => undefined)

  return onWallClock(hold)
}
