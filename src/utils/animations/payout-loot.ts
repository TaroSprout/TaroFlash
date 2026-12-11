import { gsap } from 'gsap'
import { dealAward } from './payout-awards'

const LOOT_FADE = 0.3
const LOOT_RISE = 48

export function hideLoot(heading: HTMLElement, cards: readonly HTMLElement[]) {
  gsap.set([heading, ...cards], { opacity: 0 })
}

export function restLoot(heading: HTMLElement, cards: readonly HTMLElement[]) {
  gsap.set([heading, ...cards], { clearProps: 'transform,opacity' })
}

export function dealLoot(
  heading: HTMLElement,
  cards: readonly HTMLElement[],
  onArrive: (index: number) => void
): gsap.core.Timeline {
  const timeline = gsap.timeline()

  timeline.to(heading, { opacity: 1, duration: LOOT_FADE, ease: 'out' })

  cards.forEach((card, index) => {
    const stack = { count: index + 1, peek: 0, stage: LOOT_RISE }
    const deal = dealAward(index, stack, () => onArrive(index))
    const motion = deal(card)

    timeline.add(motion, LOOT_FADE)
  })

  timeline.set([heading, ...cards], { clearProps: 'transform,opacity' })

  return timeline
}
