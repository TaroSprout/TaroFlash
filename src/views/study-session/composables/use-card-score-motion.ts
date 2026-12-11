import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { useMotionStore } from '@/stores/motion'
import { handBack, settled } from '@/utils/motion/interrupt'
import type { ScoreShown, SweepPlay } from '../machine/screen-effects'
import type { ScoreMotion } from './score-motion'
import { useStudySessionContext } from './study-session-context'
import { completionOf, type CardScoreHandle } from './use-study-session'
import { useCardScoreSweep, type CardScoreTargets } from './use-card-score-sweep'

const TENTHS = 10

const SHOWN_BEATS: ReadonlySet<string> = new Set(['sweep', 'swept'])

export function useCardScoreMotion(targets: CardScoreTargets, held_card_id: () => number | null) {
  const { view, dispatch, handles } = useStudySessionContext()
  const {
    score_beat,
    arrival_preview,
    session_loadout,
    active_card,
    handing_off,
    departing,
    pending_choice
  } = view
  const motion = useMotionStore()
  const card_sweep = useCardScoreSweep({ ...targets, loadout: () => session_loadout.value })
  const playing = shallowRef<ScoreMotion | null>(null)
  const card_score: CardScoreHandle = { play }

  const settled_shown = computed<ScoreShown>(() => {
    const preview = arrival_preview.value
    const firings = preview?.firings ?? []
    const raised = firings.reduce((sum, firing) => sum + firing.points, 0)
    const points = (preview?.points ?? 0) + raised
    const fortune = firings.reduce((sum, firing) => sum + firing.fortune, 0)

    return { points, fortune: toTenths(fortune) }
  })

  const shown = computed<ScoreShown>(() => card_sweep.counting.value ?? settled_shown.value)

  const visible = computed(() => {
    const arrival = score_beat.value.arrival
    const card_id = active_card.value?.id

    if (!arrival || card_id === undefined || arrival.card_id !== card_id) return false
    if (!SHOWN_BEATS.has(arrival.beat) || pending_choice.value !== null) return false

    return !handing_off.value && departing.value === null && held_card_id() !== card_id
  })

  onMounted(() => handles.registerCardScore(card_score))

  onBeforeUnmount(() => handles.unregisterCardScore(card_score))

  function play(sweep_play: SweepPlay) {
    halt()

    const started = motion.quiet ? null : card_sweep.sweep(sweep_play)

    if (!started) return complete(sweep_play)

    finishWhenSettled(started, sweep_play)
  }

  function finishWhenSettled(started: ScoreMotion, sweep_play: SweepPlay) {
    playing.value = started
    void settled(started.animation).then(() => {
      if (playing.value !== started) return

      playing.value = null
      complete(sweep_play)
    })
  }

  function complete(sweep_play: SweepPlay) {
    const completion = completionOf(sweep_play)

    card_sweep.clear()
    dispatch(completion)
  }

  function halt() {
    const running = playing.value

    playing.value = null
    card_sweep.clear()
    if (running) handBack(running.animation, running.targets)
  }

  return { shown, visible }
}

function toTenths(value: number): number {
  return Math.round(value * TENTHS) / TENTHS
}
