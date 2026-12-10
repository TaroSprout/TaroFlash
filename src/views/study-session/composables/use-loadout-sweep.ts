import type { SlottedKey } from '@shared/powerups'
import { useMotionScope } from '@/composables/ui'
import { sweepLoadout, type SweepSlot } from '@/utils/animations/session-header-score'
import type { PayoutFiring } from '../session-record-types'
import type { ScoreMotion } from './score-motion'

type LoadoutSweepTargets = {
  loadout: () => readonly SlottedKey[]
  cards: () => readonly HTMLElement[]
  floaters: () => readonly HTMLElement[]
}

export function useLoadoutSweep(targets: LoadoutSweepTargets) {
  const motions = useMotionScope()

  function slotsOf(firings: readonly PayoutFiring[]): SweepSlot[] {
    const cards = targets.cards()
    const floaters = targets.floaters()

    return targets.loadout().flatMap((key, slot) => {
      const card = cards[slot]
      const floater = floaters[slot]
      const fires = firings.some((firing) => firing.key === key)

      if (!card || !floater) return []

      return [{ card, floater, fires }]
    })
  }

  function sweep(firings: readonly PayoutFiring[]): ScoreMotion | null {
    const slots = slotsOf(firings)

    if (slots.length === 0) return null

    const animation = motions.add(() => sweepLoadout(slots))
    const moved = slots.flatMap(({ card, floater }) => [card, floater])

    return { animation, targets: moved }
  }

  return { sweep }
}
