import { gsap } from 'gsap'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'
import { FLIP_DURATION } from './flip'
import { STUDY_CARD_DROP_DURATION, studyCardsIn, studyCardsOut } from './study-deal'

const OFFER_CARD = '[data-offer-card]'
const OFFER_STAGGER = 0.05
const OFFER_RISE_DELAY = FLIP_DURATION + STUDY_CARD_DROP_DURATION
const CHOOSE_DROP = TRAVEL[16]
const CHOSEN_DURATION = DURATIONS[200].s
const CHOOSE_LEAVE_DURATION = DURATIONS[100].s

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

export function offerChooseEnter(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  return gsap.fromTo(
    el,
    { y: -CHOOSE_DROP, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: instant ? 0 : CHOSEN_DURATION,
      ease: 'out',
      clearProps: 'transform,opacity'
    }
  )
}

export function offerChooseLeave(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  return gsap.to(el, { opacity: 0, duration: instant ? 0 : CHOOSE_LEAVE_DURATION, ease: 'out' })
}

function offerCardsIn(el: HTMLElement): HTMLElement[] {
  const found = el.querySelectorAll<HTMLElement>(OFFER_CARD)

  return Array.from(found)
}
