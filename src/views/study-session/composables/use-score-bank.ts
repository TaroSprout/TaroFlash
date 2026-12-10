import type { gsap } from 'gsap'
import { shallowRef } from 'vue'
import { dealSfx } from '@/components/rewards'
import { useMotionScope } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'
import { BANK_COUNTED, bankFiredScore, type FiredBank } from '@/utils/animations/card-score'
import { popCount } from '@/utils/animations/session-header-score'
import { handBack, settled } from '@/utils/motion/interrupt'
import type { ScoreShown } from '../session-effects'
import type { ScoreMotion } from './score-motion'

type ScoreBankTargets = {
  points: () => HTMLElement | undefined
  fortune: () => HTMLElement | undefined
}

export type BankMotion = ScoreMotion & { counted: Promise<void> }

export function useScoreBank(targets: ScoreBankTargets) {
  const motions = useMotionScope()
  const counting = shallowRef<ScoreShown | null>(null)
  const pop = shallowRef<ScoreMotion | null>(null)

  function bank(banked: FiredBank): BankMotion | null {
    const points_el = targets.points()
    const fortune_el = targets.fortune()

    if (!points_el || !fortune_el) return null

    counting.value = banked.from

    const bank_targets = { points: points_el, fortune: fortune_el }
    const hooks = {
      onPoints: tick,
      onFortune: (fortune: number) => shift({ fortune }),
      onFire: deal
    }
    const animation = motions.add(() => bankFiredScore(banked, bank_targets, hooks))
    const moved = banked.slots.flatMap(({ card, floater }) => [card, floater])
    const counted = countedOf(animation)

    return { animation, targets: [points_el, fortune_el, ...moved], counted }
  }

  function countedOf(animation: gsap.core.Timeline): Promise<void> {
    const reached = new Promise<void>((resolve) => {
      animation.call(resolve, undefined, BANK_COUNTED)
    })

    return Promise.race([reached, settled(animation)])
  }

  function tick(points: number) {
    const points_el = targets.points()

    shift({ points })
    emitSfx('gesture.tick')

    if (points_el) popPoints(points_el)
  }

  function deal(rung: number) {
    const role = dealSfx(rung)

    emitSfx(role)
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
