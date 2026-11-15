import { motion } from '@/utils/motion/driver'
import type { MotionHandle } from '@/utils/motion/types'

const POP_IN_S = 0.18
const POP_FROM = 0.9
const POP_OUT_S = 0.12
const POP_OUT_TO = 0.94

export function popoverFade(el: HTMLElement, from: number, to: number, ms: number): MotionHandle {
  const run = motion((target, ctx) => {
    ctx.tl.fromTo(
      target,
      { opacity: from },
      { opacity: to, duration: ms / 1000, ease: 'power2.inOut' }
    )
  })

  return run(el)
}

export function popoverPopIn(el: HTMLElement): MotionHandle {
  const run = motion((target, ctx) => {
    target.style.scale = 'var(--popover-pop, 1)'
    ctx.tl.fromTo(
      target,
      { opacity: 0 },
      { opacity: 1, duration: POP_IN_S * 0.6, ease: 'power1.out' },
      0
    )
    ctx.tl.fromTo(
      target,
      { '--popover-pop': POP_FROM },
      { '--popover-pop': 1, duration: POP_IN_S, ease: 'back.out(1.6)' },
      0
    )
  })

  return run(el)
}

export function popoverPopOut(el: HTMLElement): MotionHandle {
  const run = motion((target, ctx) => {
    target.style.scale = 'var(--popover-pop, 1)'
    ctx.tl.to(target, {
      opacity: 0,
      '--popover-pop': POP_OUT_TO,
      duration: POP_OUT_S,
      ease: 'power2.in'
    })
  })

  return run(el)
}
