import { gsap } from 'gsap'
import { shallowRef } from 'vue'
import { useMotionScope } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'
import { popCount } from '@/utils/animations/payout-score'
import { countScore, popFortune } from '@/utils/animations/session-header-score'
import { handBack } from '@/utils/motion/interrupt'
import type { ScoreShown } from '../session-effects'
import type { ScoreMotion } from './score-motion'

type ScoreBankTargets = {
  points: () => HTMLElement | undefined
  fortune: () => HTMLElement | undefined
}

type Banked = { from: ScoreShown; to: ScoreShown }

const TENTHS = 10

export function useScoreBank(targets: ScoreBankTargets) {
  const motions = useMotionScope()
  const counting = shallowRef<ScoreShown | null>(null)
  const pop = shallowRef<ScoreMotion | null>(null)

  function bank(banked: Banked): ScoreMotion | null {
    const points_el = targets.points()
    const fortune_el = targets.fortune()

    if (!points_el || !fortune_el) return null

    counting.value = banked.from

    const animation = motions.add(() => bankTimeline(banked, points_el, fortune_el))

    return { animation, targets: [points_el, fortune_el] }
  }

  function bankTimeline(
    { from, to }: Banked,
    points_el: HTMLElement,
    fortune_el: HTMLElement
  ): gsap.core.Timeline {
    const timeline = gsap.timeline()
    const delta = toTenths(to.fortune - from.fortune)
    const pops = Math.round(Math.abs(delta) * TENTHS)
    const step = Math.sign(delta) / TENTHS

    function tick(points: number) {
      shift({ points })
      emitSfx('gesture.tick')
      popPoints(points_el)
    }

    function popped(index: number) {
      const fortune = index === pops - 1 ? to.fortune : toTenths(from.fortune + step * (index + 1))

      shift({ fortune })
    }

    const count = countScore(from.points, to.points, tick)
    const raise = popFortune(fortune_el, pops, popped)

    timeline.add(count)
    timeline.add(raise)

    return timeline
  }

  function shift(change: Partial<ScoreShown>) {
    if (counting.value) counting.value = { ...counting.value, ...change }
  }

  function popPoints(el: HTMLElement) {
    const previous = pop.value

    if (previous) handBack(previous.animation, previous.targets)

    pop.value = { animation: popCount(el), targets: [el] }
  }

  function clear() {
    counting.value = null
  }

  return { counting, bank, clear }
}

function toTenths(value: number): number {
  return Math.round(value * TENTHS) / TENTHS
}
