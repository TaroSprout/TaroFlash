import { defineMotion } from '@/utils/motion/driver'
import { pinOutOfFlow } from './pin-out-of-flow'

const fadeIn = defineMotion({
  from: { opacity: 0 },
  to: { opacity: 1 },
  duration: 150,
  ease: 'out',
  clearOnComplete: true
})

const fadeOut = defineMotion({
  to: { opacity: 0 },
  duration: 150,
  ease: 'in',
  interrupt: 'snap-complete'
})

export function dockKeyFadeIn(el: Element, done: () => void) {
  void fadeIn(el as HTMLElement).done.then(done)
}

export function dockKeyFadeOut(el: Element, done: () => void) {
  ;(el as HTMLElement).inert = true
  pinOutOfFlow(el as HTMLElement, { freeze: true })
  void fadeOut(el as HTMLElement).done.then(done)
}
