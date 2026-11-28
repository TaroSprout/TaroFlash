import { gsap } from 'gsap'

export function wallSeconds(seconds: number): number {
  return seconds * gsap.globalTimeline.timeScale()
}

export function onWallClock<T extends gsap.core.Animation>(animation: T): T {
  const global_scale = gsap.globalTimeline.timeScale()

  animation.timeScale(1 / global_scale)

  return animation
}
