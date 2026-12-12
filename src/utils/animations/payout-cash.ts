import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { restingDepth, type AwardStack } from './payout-awards'
import type { Play } from '@/utils/motion/transition'
import { TRAVEL } from '@/utils/motion/vocabulary'

gsap.registerPlugin(CustomEase)

const DROP = '[data-payout-drop]'
const FADE = '[data-payout-fade]'
const UNCLIP = '[data-payout-unclip]'
const CASH_DROP = 0.2
const CASH_STAGGER = 0.02
const PAGE_DROP = 0.3
const PAGE_STAGGER_SPAN = 0.12
const STACK_OFFSTAGE_GAP = 40
const PAGE_OFFSTAGE_GAP = TRAVEL[24]
const DROP_EASE = CustomEase.create('payout-award-drop', '0.4,0,1,1')

export const CASH_OUT_DURATION = PAGE_DROP + PAGE_STAGGER_SPAN

export type DropReach = (stage: HTMLElement, drop: HTMLElement) => { down: number }

export type PayoutCashOutOptions = {
  instant?: boolean
  reach: DropReach
  tick?: () => void
}

export function cashAward(index: number, depth: number, { count, peek, stage }: AwardStack): Play {
  const rest_depth = restingDepth(index, count)
  const offset = depth * CASH_STAGGER

  return (el) => {
    const y = rest_depth * peek + stage + STACK_OFFSTAGE_GAP
    const to = { y, duration: CASH_DROP, delay: offset, ease: DROP_EASE }

    return gsap.to(el, to)
  }
}

export function payoutCashOut(
  el: HTMLElement,
  { instant = false, reach, tick }: PayoutCashOutOptions
): gsap.core.Timeline {
  const drop_list = el.querySelectorAll<HTMLElement>(DROP)
  const drops = Array.from(drop_list)
  const fades = el.querySelectorAll<HTMLElement>(FADE)
  const unclips = el.querySelectorAll<HTMLElement>(UNCLIP)
  const duration = instant ? 0 : PAGE_DROP
  const timeline = gsap.timeline()

  if (unclips.length > 0) timeline.set(unclips, { overflow: 'visible' }, 0)
  if (drops.length > 0) {
    const y = sharedDropOf(el, drops, reach)
    const stagger = { amount: instant ? 0 : PAGE_STAGGER_SPAN, from: 'end' as const }

    timeline.to(drops, { y, duration, stagger, ease: DROP_EASE }, 0)
    if (tick) tickDrops(timeline, drops.length, { tick, instant })
  }
  if (fades.length > 0) timeline.to(fades, { opacity: 0, duration, ease: 'out' }, 0)

  return timeline
}

function tickDrops(
  timeline: gsap.core.Timeline,
  count: number,
  { tick, instant }: { tick: () => void; instant: boolean }
) {
  const ticks = instant ? 1 : count
  const each = count > 1 ? PAGE_STAGGER_SPAN / (count - 1) : 0

  for (let index = 0; index < ticks; index++) timeline.call(tick, undefined, index * each)
}

function sharedDropOf(stage: HTMLElement, drops: HTMLElement[], reach: DropReach): number {
  const downs = drops.map((drop) => reach(stage, drop).down)

  return Math.max(...downs) + PAGE_OFFSTAGE_GAP
}
