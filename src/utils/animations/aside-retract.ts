import { gsap } from 'gsap'

const DURATION = 0.2
const FADE_DURATION = DURATION / 2
const EASE = 'power2.inOut'

export function retractAside(el: HTMLElement) {
  return new Promise<void>((resolve) => {
    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(el, { display: 'none' })
        resolve()
      }
    })

    tl.to(el, { x: el.offsetWidth, duration: DURATION, ease: EASE }, 0)
    tl.to(el, { autoAlpha: 0, duration: FADE_DURATION, ease: EASE }, 0)
  })
}

/** Reverse of {@link retractAside} — slides the aside back in and reclaims its column. */
export function restoreAside(el: HTMLElement) {
  gsap.set(el, { clearProps: 'display' })

  return new Promise<void>((resolve) => {
    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(el, { clearProps: 'transform,visibility,opacity' })
        resolve()
      }
    })

    tl.to(el, { x: 0, duration: DURATION, ease: EASE }, 0)
    tl.to(el, { autoAlpha: 1, duration: FADE_DURATION, ease: EASE }, FADE_DURATION)
  })
}

/** Drops the aside straight into a pose with no animation, for the initial mount. */
export function snapAside(el: HTMLElement, retracted: boolean) {
  if (retracted) gsap.set(el, { x: el.offsetWidth, autoAlpha: 0, display: 'none' })
  else gsap.set(el, { clearProps: 'transform,visibility,opacity,display' })
}
