import { defineMotion } from '@/utils/motion/driver'
import { motionTransition } from '@/utils/motion/transition'

const heroEnter = defineMotion({
  from: { opacity: 0 },
  to: { opacity: 1 },
  duration: 200,
  ease: 'in-out',
  clearOnComplete: true
})

const heroLeave = defineMotion({
  to: { opacity: 0 },
  duration: 300,
  ease: 'in-out',
  interrupt: 'snap-complete'
})

export const payoutHeroTransition = motionTransition(heroEnter, heroLeave)
