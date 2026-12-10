import type { gsap } from 'gsap'
import { FLIP_DURATION } from './flip'
import { STUDY_CARD_DROP_DURATION, studyCardsIn, studyCardsOut } from './study-deal'

const OFFER_CARD = '[data-offer-card]'
const OFFER_STAGGER = 0.05
const OFFER_RISE_DELAY = FLIP_DURATION + STUDY_CARD_DROP_DURATION

export type StudyOfferOptions = {
  instant: boolean
}

export function studyOfferEnter(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  const cards = offerCardsIn(el)

  return studyCardsIn(cards, { instant, delay: OFFER_RISE_DELAY, each: OFFER_STAGGER })
}

export function studyOfferLeave(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  const cards = offerCardsIn(el)

  return studyCardsOut(cards, { instant, delay: 0, each: 0 })
}

export function stageCardStow(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  return studyCardsOut([el], { instant, delay: FLIP_DURATION, each: 0 })
}

export function stageCardReturn(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  return studyCardsIn([el], { instant, delay: STUDY_CARD_DROP_DURATION, each: 0 })
}

function offerCardsIn(el: HTMLElement): HTMLElement[] {
  const found = el.querySelectorAll<HTMLElement>(OFFER_CARD)

  return Array.from(found)
}
