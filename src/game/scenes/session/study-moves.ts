import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import type { Round } from '@/game/session/round'
import type { Drag, Journey, Move } from '@/game/stage'
import { emitSfx } from '@/sfx/bus'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { wallSeconds } from '@/utils/motion/wall-clock'
import type { StudySpot } from './study-spots'

gsap.registerPlugin(CustomEase)

const FLING_EASE = CustomEase.create('study-card-fling', '0,0,0.58,1')

const FLY_OFF: Move = { duration: 0.25, ease: FLING_EASE }

const SNAP_BACK: Move = { duration: 0.15, ease: FLING_EASE }

export const STUDY_DRAG: Drag = { axis: 'x', tilt: 0.1, back: SNAP_BACK }

export function journeyTo(spot: StudySpot, round: Round): Journey {
  const move = spot === 'current' ? arrival(round) : FLY_OFF

  return { ...move, to: spot }
}

function arrival({ history }: Round): Move {
  return {
    duration: DURATIONS[300].s,
    ease: 'out',
    delay: history.length > 0 ? wallSeconds(FLY_OFF.duration) : 0,
    onStart: () => emitSfx('nav.page-forward')
  }
}
