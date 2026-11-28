import { gsap } from 'gsap'
import { useMotionStore } from '@/stores/motion'

const SHAKE_DISTANCE = 6
const SHAKE_STEP_DURATION = 0.08

export function shake(el: HTMLElement): Promise<void> {
  if (useMotionStore().quiet) return Promise.resolve()

  const timeline = gsap
    .timeline()
    .to(el, { x: -SHAKE_DISTANCE, duration: SHAKE_STEP_DURATION })
    .to(el, { x: SHAKE_DISTANCE, duration: SHAKE_STEP_DURATION })
    .to(el, { x: -SHAKE_DISTANCE, duration: SHAKE_STEP_DURATION })
    .to(el, { x: 0, duration: SHAKE_STEP_DURATION })
    .set(el, { clearProps: 'transform,opacity' })

  return new Promise((resolve) => {
    void timeline.then(() => resolve())
  })
}
