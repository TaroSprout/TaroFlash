import { gsap } from 'gsap'

export function settled(animation: gsap.core.Animation): Promise<void> {
  return new Promise((resolve) => {
    animation.eventCallback('onInterrupt', () => resolve())
    void animation.then(() => resolve())
  })
}

export function handBack(animation: gsap.core.Animation, target: gsap.TweenTarget) {
  if (animation.progress() === 1) return

  animation.kill()
  gsap.set(target, { clearProps: 'transform,opacity' })
}
