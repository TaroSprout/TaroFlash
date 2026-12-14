import { shallowRef } from 'vue'
import { dealSfx } from '@/components/rewards'
import { standingAt, type RoundStanding } from '@/composables/study-session'
import { useMotionScope } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'
import { BANK_COUNTED, bankFiredScore, type FiredBank } from '@/utils/animations/card-score'
import { popCount, popLanding } from '@/utils/animations/session-header-score'
import { handBack, settled, untilLabel } from '@/utils/motion/interrupt'
import type { Play } from '@/utils/motion/transition'
import type { RoundScore } from '@type/study-session'
import type { ScoreMotion } from './score-motion'

type ScoreBankTargets = {
  points: () => HTMLElement | undefined
  fortune: () => HTMLElement | undefined
}

type StandingBank = FiredBank & { to: RoundStanding }

export type BankMotion = ScoreMotion & { counted: Promise<void> }

export function useScoreBank(targets: ScoreBankTargets, onShift: (shown: RoundStanding) => void) {
  const motions = useMotionScope()
  const counting = shallowRef<RoundStanding | null>(null)
  const pop = shallowRef<ScoreMotion | null>(null)

  function bank(banked: StandingBank): BankMotion | null {
    const points_el = targets.points()
    const fortune_el = targets.fortune()

    if (!points_el || !fortune_el) return null

    counting.value = standingAt(banked.to.target, banked.from)

    const bank_targets = { points: points_el, fortune: fortune_el }
    const landing = Math.floor(banked.to.points)
    const hooks = {
      onPoints: (points: number) => tick(points, points === landing ? popLanding : popCount),
      onFortune: (fortune: number) => shift({ fortune }),
      onFire: deal
    }
    const animation = motions.add(() => bankFiredScore(banked, bank_targets, hooks))
    const moved = banked.slots.flatMap(({ card, floater }) => [card, floater])
    const finished = settled(animation)
    const counted = untilLabel(animation, BANK_COUNTED, finished)

    return { animation, targets: [points_el, fortune_el, ...moved], counted }
  }

  function tick(points: number, play: Play) {
    const points_el = targets.points()

    shift({ points })
    emitSfx('gesture.tick')

    if (points_el) popPoints(points_el, play)
  }

  function deal(rung: number) {
    const role = dealSfx(rung)

    emitSfx(role)
  }

  function shift(change: Partial<RoundScore>) {
    if (!counting.value) return

    const score = { ...counting.value, ...change }

    counting.value = standingAt(score.target, score)
    onShift(counting.value)
  }

  function popPoints(el: HTMLElement, play: Play) {
    const previous = pop.value

    if (previous) handBack(previous.animation, previous.targets)

    pop.value = { animation: play(el), targets: [el] }
  }

  function clear() {
    counting.value = null
  }

  return { counting, bank, clear }
}
