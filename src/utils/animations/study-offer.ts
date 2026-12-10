import { gsap } from 'gsap'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'
import { FLIP_DURATION } from './flip'
import {
  STUDY_CARD_DROP_DURATION,
  STUDY_CARD_RISE_DURATION,
  studyCardsIn,
  studyCardsOut
} from './study-deal'

const OFFER_RISER = '[data-offer-rise]'
const CHOOSE_ANCHOR = '[data-offer-choose]'
const OFFER_STAGGER = 0.05
const MAX_OFFERED = 3
const OFFER_RISE_DELAY = FLIP_DURATION + STUDY_CARD_DROP_DURATION
const OFFER_FALL_SPAN = STUDY_CARD_RISE_DURATION + OFFER_STAGGER * (MAX_OFFERED - 1)
const CHOOSE_DROP = TRAVEL[16]
const CHOSEN_DURATION = DURATIONS[200].s
const CHOOSE_LEAVE_DURATION = DURATIONS[100].s
const DIP_TRAVEL = TRAVEL[16]
const DIP_DURATION = DURATIONS[200].s
const DIP_LEGS = 2
const DIP_LEG_DURATION = DIP_DURATION / DIP_LEGS
const AT_REST = { y: 0, opacity: 1 }
const RESTED_PROPS = 'transform,opacity'

export type StudyOfferOptions = {
  instant: boolean
}

export type RestackHooks = {
  apart: number[]
  onBottom: () => void
  onDone: () => void
}

type Backwards = {
  rested: HTMLElement[]
  delay: number
}

export function studyOfferEnter(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  const risers = marked(el, OFFER_RISER)

  return studyCardsIn(risers, { instant, delay: OFFER_RISE_DELAY, each: OFFER_STAGGER })
}

export function studyOfferLeave(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  const risers = marked(el, OFFER_RISER)
  const rise = studyCardsIn(risers, { instant, delay: 0, each: OFFER_STAGGER })
  const entry = gsap.timeline().add(rise, 0)

  if (marked(el, CHOOSE_ANCHOR).length > 0) {
    const drop = offerChooseEnter(el, { instant })
    const at = Math.max(0, rise.totalDuration() - drop.duration())

    entry.add(drop, at)
  }

  return playedBackwards(entry, { rested: [], delay: 0 })
}

export function stageCardStow(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  return studyCardsOut([el], { instant, delay: FLIP_DURATION, each: 0 })
}

export function stageCardReturn(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  gsap.set(el, AT_REST)

  const drop = studyCardsOut([el], { instant, delay: 0, each: 0 })
  const delay = instant ? 0 : OFFER_FALL_SPAN

  return playedBackwards(drop, { rested: [el], delay })
}

export function offerChooseEnter(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  const anchors = marked(el, CHOOSE_ANCHOR)

  return gsap.fromTo(
    anchors,
    { y: -CHOOSE_DROP, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: instant ? 0 : CHOSEN_DURATION,
      ease: 'out',
      clearProps: RESTED_PROPS
    }
  )
}

export function offerChooseLeave(el: HTMLElement, { instant }: StudyOfferOptions): gsap.core.Tween {
  const anchors = marked(el, CHOOSE_ANCHOR)

  return gsap.to(anchors, {
    opacity: 0,
    duration: instant ? 0 : CHOOSE_LEAVE_DURATION,
    ease: 'out'
  })
}

export function offerCardsRestack(
  risers: HTMLElement[],
  { apart, onBottom, onDone }: RestackHooks
): gsap.core.Timeline {
  const settle = () => {
    gsap.set(risers, { clearProps: 'transform' })
    onDone()
  }
  const timeline = gsap.timeline({ onComplete: settle })
  const restackAtBottom = () => {
    onBottom()
    requestAnimationFrame(() => resumeUnlessKilled(timeline))
  }

  return timeline
    .to(risers, {
      x: (index: number) => apart[index] ?? 0,
      y: DIP_TRAVEL,
      duration: DIP_LEG_DURATION,
      ease: 'out',
      overwrite: 'auto'
    })
    .addPause('>', restackAtBottom)
    .to(risers, { x: 0, y: 0, duration: DIP_LEG_DURATION, ease: 'in-out' })
}

function resumeUnlessKilled(timeline: gsap.core.Timeline) {
  if (timeline.parent) timeline.resume()
}

function playedBackwards(
  forward: gsap.core.Animation,
  { rested, delay }: Backwards
): gsap.core.Tween {
  const timeline = gsap.timeline({ paused: true }).add(forward, 0)

  timeline.progress(1)

  const end = timeline.duration()

  return timeline.tweenFromTo(end, 0, {
    delay,
    onComplete: () => {
      if (rested.length > 0) gsap.set(rested, { clearProps: RESTED_PROPS })
    }
  })
}

function marked(el: HTMLElement, selector: string): HTMLElement[] {
  const found = el.querySelectorAll<HTMLElement>(selector)

  return Array.from(found)
}
