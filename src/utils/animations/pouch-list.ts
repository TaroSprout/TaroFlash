import { gsap } from 'gsap'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'
import { staggerIn, staggerOut } from './stagger-deal'

const CARD = '[data-pouch-card]'
const POUCH_TRAVEL = TRAVEL[24]
const POUCH_ENTER_DURATION = DURATIONS[200].s
const POUCH_LEAVE_DURATION = DURATIONS[150].s
const POUCH_STAGGER = 0.04

export type PouchListOptions = {
  instant?: boolean
}

export function pouchListEnter(
  el: HTMLElement,
  { instant = false }: PouchListOptions = {}
): gsap.core.Timeline {
  const cards = cardsOf(el)
  const timeline = gsap.timeline()

  if (cards.length === 0) return timeline

  const drop = staggerIn(cards, {
    travel: -POUCH_TRAVEL,
    duration: POUCH_ENTER_DURATION,
    each: POUCH_STAGGER,
    instant
  })

  timeline.add(drop, 0)

  if (instant) timeline.progress(1)

  return timeline
}

export function pouchListLeave(
  el: HTMLElement,
  { instant = false }: PouchListOptions = {}
): gsap.core.Timeline {
  const cards = cardsOf(el)
  const timeline = gsap.timeline()

  if (cards.length === 0) return timeline

  const lift = staggerOut(cards, {
    travel: -POUCH_TRAVEL,
    duration: POUCH_LEAVE_DURATION,
    each: POUCH_STAGGER,
    instant
  })

  timeline.add(lift, 0)

  if (instant) timeline.progress(1)

  return timeline
}

function cardsOf(el: HTMLElement): HTMLElement[] {
  const found = el.querySelectorAll<HTMLElement>(CARD)

  return Array.from(found)
}
