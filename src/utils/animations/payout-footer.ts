import { gsap } from 'gsap'
import { revealFooter } from './payout-awards'
import { countScore } from './session-header-score'

export type FooterRevealHooks = {
  onEnter: () => void
  onCount: (value: number) => void
}

export function revealAndCount(
  el: HTMLElement,
  total: number,
  { onEnter, onCount }: FooterRevealHooks
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  const rise = revealFooter(onEnter)(el)
  const count = countScore(0, total, onCount)

  timeline.add(rise)
  timeline.add(count)

  return timeline
}
