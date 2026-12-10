import { gsap } from 'gsap'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'
import { motionTransition } from '@/utils/motion/transition'
import { RETURN_OVERLAP, handDealOut } from './hand-deal'
import type { Sight, Tick } from './hand-tiles-deal'
import { pinOutOfFlow } from './pin-out-of-flow'
import { staggerIn, staggerOut } from './stagger-deal'

const SLOT = '[data-study-slot]'
const CARD = '[data-deal-card]'
const SLOT_TRAVEL = TRAVEL[24]
const SLOT_RISE_DURATION = DURATIONS[200].s
const SLOT_STAGGER = 0.04
const CARD_TRAVEL = TRAVEL[96]
export const STUDY_CARD_RISE_DURATION = DURATIONS[300].s

export const STUDY_CARD_DROP_DURATION = DURATIONS[150].s

type Instant = () => boolean

export type StudyDealCues = {
  tick?: Tick
  seen?: Sight
}

type StudySlotsInOptions = {
  instant: boolean
}

export type StudyCardsMotion = {
  instant: boolean
  delay: number
  each: number
}

type StudyDealInOptions = {
  instant: boolean
  delay: number
}

export function studyDealBeforeEnter(el: Element) {
  const dealt = [...markedIn(el, SLOT), ...markedIn(el, CARD)]

  if (dealt.length > 0) gsap.set(dealt, { opacity: 0 })
}

export function studyDealSwap(instant: Instant, { tick, seen }: StudyDealCues = {}) {
  let hand_leave: gsap.core.Animation | null = null

  function enterDelay(): number {
    if (!hand_leave) return 0

    const remaining = hand_leave.duration() - hand_leave.time()

    return Math.max(0, remaining - RETURN_OVERLAP)
  }

  function leave(el: HTMLElement): gsap.core.Animation {
    const now = instant()

    pinOutOfFlow(el, { lockHeight: true })
    hand_leave = handDealOut(el, { instant: now, tick, seen })

    return hand_leave
  }

  function enter(el: HTMLElement): gsap.core.Animation {
    const delay = enterDelay()
    const now = instant()

    return studyDealIn(el, { instant: now, delay })
  }

  return motionTransition(enter, leave)
}

export function studyCardsIn(
  cards: HTMLElement[],
  { instant, delay, each }: StudyCardsMotion
): gsap.core.Tween {
  return staggerIn(cards, {
    travel: CARD_TRAVEL,
    duration: STUDY_CARD_RISE_DURATION,
    each,
    delay,
    instant
  })
}

export function studyCardsOut(
  cards: HTMLElement[],
  { instant, delay, each }: StudyCardsMotion
): gsap.core.Tween {
  return staggerOut(cards, {
    travel: CARD_TRAVEL,
    duration: STUDY_CARD_DROP_DURATION,
    each,
    delay,
    instant
  })
}

function studySlotsIn(slots: HTMLElement[], { instant }: StudySlotsInOptions): gsap.core.Tween {
  return staggerIn(slots, {
    travel: SLOT_TRAVEL,
    duration: SLOT_RISE_DURATION,
    each: SLOT_STAGGER,
    instant
  })
}

function studyDealIn(el: HTMLElement, { instant, delay }: StudyDealInOptions): gsap.core.Timeline {
  const timeline = gsap.timeline({ delay: instant ? 0 : delay })
  const slots = markedIn(el, SLOT)
  const cards = markedIn(el, CARD)

  if (slots.length > 0) {
    const rise = studySlotsIn(slots, { instant })

    timeline.add(rise, 0)
  }

  if (cards.length > 0) {
    const rise = studyCardsIn(cards, { instant, delay: 0, each: 0 })

    timeline.add(rise)
  }

  if (instant) timeline.progress(1)

  return timeline
}

export function markedIn(el: Element, selector: string): HTMLElement[] {
  const found = el.querySelectorAll<HTMLElement>(selector)

  return Array.from(found)
}
