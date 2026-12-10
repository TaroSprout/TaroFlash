import { shallowRef } from 'vue'
import { useMotionScope } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'
import { popCount } from '@/utils/animations/payout-score'
import { bankScore } from '@/utils/animations/session-header-score'
import { handBack } from '@/utils/motion/interrupt'
import type { ScoreShown } from '../session-effects'
import type { ScoreMotion } from './score-motion'

type ScoreBankTargets = {
  points: () => HTMLElement | undefined
  fortune: () => HTMLElement | undefined
}

type Banked = { from: ScoreShown; to: ScoreShown }

export function useScoreBank(targets: ScoreBankTargets) {
  const motions = useMotionScope()
  const counting = shallowRef<ScoreShown | null>(null)
  const pop = shallowRef<ScoreMotion | null>(null)

  function bank(banked: Banked): ScoreMotion | null {
    const points_el = targets.points()
    const fortune_el = targets.fortune()

    if (!points_el || !fortune_el) return null

    counting.value = banked.from

    const bank_targets = { points: points_el, fortune: fortune_el }
    const hooks = { onPoints: tick, onFortune: (fortune: number) => shift({ fortune }) }
    const animation = motions.add(() => bankScore(banked, bank_targets, hooks))

    return { animation, targets: [points_el, fortune_el] }
  }

  function tick(points: number) {
    const points_el = targets.points()

    shift({ points })
    emitSfx('gesture.tick')

    if (points_el) popPoints(points_el)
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
