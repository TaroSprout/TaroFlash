import { shallowRef } from 'vue'
import type { SlottedKey } from '@shared/powerups'
import { dealSfx } from '@/components/rewards'
import { useMotionScope } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'
import { cardScoreSlots, sweepCardScore } from '@/utils/animations/card-score'
import type { RoundScore } from '@type/study-session'
import type { SweepPlay } from '../machine/screen-effects'
import type { ScoreMotion } from './score-motion'

export type CardScoreTargets = {
  points: () => HTMLElement | undefined
  fortune: () => HTMLElement | undefined
  cards: () => readonly HTMLElement[]
  floaters: () => readonly HTMLElement[]
}

type CardScoreSweepOptions = CardScoreTargets & {
  loadout: () => readonly SlottedKey[]
}

export function useCardScoreSweep(options: CardScoreSweepOptions) {
  const motions = useMotionScope()
  const counting = shallowRef<RoundScore | null>(null)

  function sweep({ points, steps }: SweepPlay): ScoreMotion | null {
    const points_el = options.points()
    const fortune_el = options.fortune()

    if (!points_el || !fortune_el) return null

    const base = { points, fortune: 0 }
    const loadout = options.loadout()
    const slot_targets = { cards: options.cards(), floaters: options.floaters() }
    const slots = cardScoreSlots(loadout, slot_targets, steps)
    const label = { points: points_el, fortune: fortune_el }
    const hooks = {
      onPoints: tick,
      onFortune: (fortune: number) => shift({ fortune }),
      onFire: deal
    }

    counting.value = { ...base, points: 0 }

    const animation = motions.add(() => sweepCardScore({ slots, base }, label, hooks))
    const moved = slots.flatMap(({ card, floater }) => [card, floater])

    return { animation, targets: [points_el, fortune_el, ...moved] }
  }

  function tick(points: number) {
    shift({ points })
    emitSfx('gesture.tick')
  }

  function deal(rung: number) {
    const role = dealSfx(rung)

    emitSfx(role)
  }

  function shift(change: Partial<RoundScore>) {
    if (counting.value) counting.value = { ...counting.value, ...change }
  }

  function clear() {
    counting.value = null
  }

  return { counting, sweep, clear }
}
