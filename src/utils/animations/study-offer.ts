import { gsap } from 'gsap'
import { studySlotsIn } from './study-deal'

const TILE = '[data-offer-tile]'

export type StudyOfferOptions = {
  instant?: boolean
}

export function studyOfferEnter(
  el: HTMLElement,
  { instant = false }: StudyOfferOptions = {}
): gsap.core.Timeline {
  const found = el.querySelectorAll<HTMLElement>(TILE)
  const tiles = Array.from(found)
  const timeline = gsap.timeline()

  if (tiles.length === 0) return timeline

  const rise = studySlotsIn(tiles, { instant })

  timeline.add(rise, 0)

  if (instant) timeline.progress(1)

  return timeline
}

export function studyOfferLeave(): gsap.core.Timeline {
  return gsap.timeline()
}
