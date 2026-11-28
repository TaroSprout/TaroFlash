import { gsap } from 'gsap'

const POP_IN_S = 0.18
const POP_FROM = 0.9
const POP_OUT_S = 0.12
const POP_OUT_TO = 0.94

export function popoverFade(el: HTMLElement, from: number, to: number, ms: number) {
  return gsap.fromTo(
    el,
    { opacity: from },
    { opacity: to, duration: ms / 1000, ease: 'power2.inOut' }
  )
}

export function popoverPopIn(el: HTMLElement) {
  const timeline = gsap.timeline()

  el.style.scale = 'var(--popover-pop, 1)'
  timeline.fromTo(
    el,
    { opacity: 0 },
    { opacity: 1, duration: POP_IN_S * 0.6, ease: 'power1.out' },
    0
  )
  timeline.fromTo(
    el,
    { '--popover-pop': POP_FROM },
    { '--popover-pop': 1, duration: POP_IN_S, ease: 'back.out(1.6)' },
    0
  )

  return timeline
}

export function popoverPopOut(el: HTMLElement) {
  el.style.scale = 'var(--popover-pop, 1)'

  return gsap.to(el, {
    opacity: 0,
    '--popover-pop': POP_OUT_TO,
    duration: POP_OUT_S,
    ease: 'power2.in'
  })
}
