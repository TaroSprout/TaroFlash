import { computed, onScopeDispose, ref } from 'vue'
import Tally from '@/game/components/tally.vue'
import type { SessionInput } from '@/game/session/machine'
import { standingOf } from '@/game/session/round'
import type { Arrangement, Journey, StageObject } from '@/game/stage'
import { useMotionStore } from '@/stores/motion'
import { countScore } from '@/utils/animations/session-header-score'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { wallSeconds } from '@/utils/motion/wall-clock'
import { cornerOf } from './corner-spots'
import { FLY_OFF } from './study-moves'
import type { StudyScene } from './study-scene'

export type ScoreScene = Omit<StudyScene, 'cards' | 'is_hand_open'>

type TallyProps = { count: number; kind: 'score' | 'target' }

type TallyPlace = { x: number; y: number; scale: number }

const AWAY_RISE = 150
const LEAVE: Journey = { to: 'away', duration: DURATIONS[300].s, ease: 'out' }

export function useScoreScene({ session, send, space }: ScoreScene) {
  const motion = useMotionStore()
  const counting = ref<number | null>(null)
  let count: gsap.core.Tween | undefined

  const standing = computed(() => standingOf(session.value.round))
  const total = computed(() => Math.floor(standing.value.score))
  const shown = computed(() => {
    if (motion.prefers_reduced_motion) return total.value

    return counting.value ?? total.value
  })

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []

    const { x, score_y, target_y, text_scale: scale } = cornerOf(space.value)
    const { target } = standing.value

    return [
      tally({ count: shown.value, kind: 'score' }, { x, y: score_y, scale }),
      tally({ count: target, kind: 'target' }, { x, y: target_y, scale })
    ]
  })

  onScopeDispose(() => count?.kill())

  function tally(props: TallyProps, { x, y: shown_y, scale }: TallyPlace): StageObject {
    const { phase, round } = session.value
    const is_shown = phase === 'studying'
    const y = is_shown ? shown_y : shown_y - AWAY_RISE
    const placement = { x, y, tilt: 0, scale, depth: -round.cards.length }
    const journey = is_shown ? arrival() : LEAVE

    return { id: `round-${props.kind}`, component: Tally, props, placement, journey }
  }

  function sendAndCount(input: SessionInput) {
    const before = total.value
    const from = shown.value

    send(input)

    if (total.value <= before || motion.prefers_reduced_motion) return

    countUp(from, total.value)
  }

  function countUp(from: number, to: number) {
    count?.kill()
    counting.value = from
    count = countScore(from, to, (value) => (counting.value = value === to ? null : value))
  }

  return { arrangement, send: sendAndCount }
}

function arrival(): Journey {
  return { ...LEAVE, to: 'shown', delay: wallSeconds(FLY_OFF.duration) }
}
