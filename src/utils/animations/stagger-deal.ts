import { gsap } from 'gsap'

export type StaggerInOptions = {
  travel: number
  duration: number
  each: number
  delay?: number
  instant?: boolean
}

export type StaggerOutOptions = {
  travel: number
  duration: number
  each: number
  delay?: number
  instant?: boolean
}

export function staggerIn(
  targets: HTMLElement[],
  { travel, duration, each, delay = 0, instant = false }: StaggerInOptions
): gsap.core.Tween {
  return gsap.fromTo(
    targets,
    { y: travel, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: instant ? 0 : duration,
      ease: 'spring',
      delay: instant ? 0 : delay,
      stagger: instant ? 0 : each,
      clearProps: 'transform,opacity'
    }
  )
}

export function staggerOut(
  targets: HTMLElement[],
  { travel, duration, each, delay = 0, instant = false }: StaggerOutOptions
): gsap.core.Tween {
  return gsap.to(targets, {
    y: travel,
    opacity: 0,
    duration: instant ? 0 : duration,
    ease: 'out',
    delay: instant ? 0 : delay,
    stagger: { each: instant ? 0 : each, from: 'end' }
  })
}
