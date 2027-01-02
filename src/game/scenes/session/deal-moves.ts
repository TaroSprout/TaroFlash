import { gsap } from 'gsap'
import type { Grip, Journey, Move } from '@/game/stage'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { FLY_OFF } from './study-moves'

const RISE_UP: Move = { duration: DURATIONS[150].s, ease: 'out' }

export const RISE_GRIP: Grip = {
  lag: 0,
  scrolling: { notch: 'pulls', holds_still_ms: 0 },
  take: ({ position, selection, onMove }) => {
    const settleOn = (stop: number) => ({ stop, settle })
    const stay = () => settleOn(selection.selected_stop.value)

    function settle() {
      if (position.isAtRest()) return null

      return gsap.to(position, { from_selected: 0, ...RISE_UP, onUpdate: onMove })
    }

    return { grab: stay, pullTo: () => null, letGo: stay, settleOn }
  }
}

export function pileJourneyTo(slot: number): Journey {
  return { ...FLY_OFF, to: `pile-${slot}` }
}
