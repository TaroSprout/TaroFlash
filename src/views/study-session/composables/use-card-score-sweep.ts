import { shallowRef } from 'vue'
import type { SlottedKey } from '@shared/powerups'
import { dealSfx } from '@/components/rewards'
import { useMotionScope } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'
import { sweepCardScore, type CardScoreSlot } from '@/utils/animations/card-score'
import type { ScoreShown, SweepPlay } from '../session-effects'
import type { PayoutFiring } from '../session-record-types'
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
  const counting = shallowRef<ScoreShown | null>(null)

  function sweep({ points, firings }: SweepPlay): ScoreMotion | null {
    const points_el = options.points()
    const fortune_el = options.fortune()

    if (!points_el || !fortune_el) return null

    const base = { points, fortune: 0 }
    const slots = slotsOf(firings)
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

  function slotsOf(firings: readonly PayoutFiring[]): CardScoreSlot[] {
    const cards = options.cards()
    const floaters = options.floaters()

    return options.loadout().flatMap((key, slot) => {
      const card = cards[slot]
      const floater = floaters[slot]
      const fired = firings.find((firing) => firing.key === key)

      if (!card || !floater) return []

      return [{ card, floater, fires: fired !== undefined, firing: fired?.fortune ?? 0 }]
    })
  }

  function tick(points: number) {
    shift({ points })
    emitSfx('gesture.tick')
  }

  function deal(rung: number) {
    const role = dealSfx(rung)

    emitSfx(role)
  }

  function shift(change: Partial<ScoreShown>) {
    if (counting.value) counting.value = { ...counting.value, ...change }
  }

  function clear() {
    counting.value = null
  }

  return { counting, sweep, clear }
}
