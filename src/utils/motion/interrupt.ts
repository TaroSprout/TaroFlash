import { gsap } from 'gsap'

const settling = new WeakMap<gsap.core.Animation, Promise<void>>()

export function settled(animation: gsap.core.Animation): Promise<void> {
  const known = settling.get(animation)

  if (known) return known

  const promise = new Promise<void>((resolve) => {
    animation.eventCallback('onInterrupt', () => resolve())
    void animation.then(() => resolve())
  })

  settling.set(animation, promise)

  return promise
}

export function doneWhenSettled(animation: gsap.core.Animation, done: () => void) {
  void settled(animation).then(() => done())
}

export function handBack(animation: gsap.core.Animation, target: gsap.TweenTarget) {
  if (animation.progress() === 1) return

  animation.kill()
  gsap.set(target, { clearProps: 'transform,opacity' })
}

export function untilLabel(
  timeline: gsap.core.Timeline,
  label: string,
  finished: Promise<void>
): Promise<void> {
  const reached = new Promise<void>((resolve) => {
    timeline.call(resolve, undefined, label)
  })

  return Promise.race([reached, finished])
}
