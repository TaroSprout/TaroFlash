import { gsap } from 'gsap'

export function tweenFromUnlessMoving(
  el: HTMLElement,
  from: gsap.TweenVars,
  to: gsap.TweenVars
): gsap.core.Tween {
  const vars = { ...to, overwrite: 'auto' as const }

  if (gsap.isTweening(el)) return gsap.to(el, vars)

  return gsap.fromTo(el, from, vars)
}
