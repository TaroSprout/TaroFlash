import { gsap } from 'gsap'

export function settled(animation: gsap.core.Animation): Promise<void> {
  return new Promise((resolve) => {
    animation.eventCallback('onInterrupt', () => resolve())
    void animation.then(() => resolve())
  })
}

export function doneWhenSettled(animation: gsap.core.Animation, done: () => void) {
  void settled(animation).then(() => done())
}

export function handBack(animation: gsap.core.Animation, target: gsap.TweenTarget) {
  if (animation.progress() === 1) return

  animation.kill()
  gsap.set(target, { clearProps: 'transform,opacity' })
}
