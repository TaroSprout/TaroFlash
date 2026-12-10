import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import type { SlottedKey } from '@shared/powerups'
import { useMotionStore } from '@/stores/motion'
import { handBack, settled } from '@/utils/motion/interrupt'
import type { ScorePlay, ScoreShown } from '../session-effects'
import type { ScoreMotion } from './score-motion'
import { useStudySessionContext } from './study-session-context'
import { completionOf, type ScoreHeaderHandle } from './use-study-session'
import { useLoadoutSweep } from './use-loadout-sweep'
import { useScoreBank } from './use-score-bank'

type HeaderScoreTargets = {
  points: () => HTMLElement | undefined
  fortune: () => HTMLElement | undefined
  cards: () => readonly HTMLElement[]
  floaters: () => readonly HTMLElement[]
}

export function useHeaderScoreMotion(targets: HeaderScoreTargets) {
  const { view, dispatch, handles } = useStudySessionContext()
  const { score_beat, arrival_preview, session_loadout } = view
  const motion = useMotionStore()
  const loadout_sweep = useLoadoutSweep({ loadout: () => session_loadout.value, ...targets })
  const score_bank = useScoreBank(targets)
  const playing = shallowRef<ScoreMotion | null>(null)
  const header: ScoreHeaderHandle = { play }

  const shown = computed<ScoreShown>(() => score_bank.counting.value ?? score_beat.value.shown)

  const slot_raises = computed(() =>
    session_loadout.value.map((key: SlottedKey) => {
      const firing = arrival_preview.value?.firings.find((fired) => fired.key === key)

      return firing?.fortune ?? null
    })
  )

  onMounted(() => handles.registerScoreHeader(header))

  onBeforeUnmount(() => handles.unregisterScoreHeader(header))

  function play(score_play: ScorePlay) {
    const from = shown.value

    halt()

    const started = motion.quiet ? null : start(score_play, from)

    if (!started) return complete(score_play)

    finishWhenSettled(started, score_play)
  }

  function start(score_play: ScorePlay, from: ScoreShown): ScoreMotion | null {
    if (score_play.beat === 'sweep') return loadout_sweep.sweep(score_play.firings)

    return score_bank.bank({ from, to: score_play.to })
  }

  function finishWhenSettled(started: ScoreMotion, score_play: ScorePlay) {
    playing.value = started
    void settled(started.animation).then(() => {
      if (playing.value !== started) return

      playing.value = null
      complete(score_play)
    })
  }

  function complete(score_play: ScorePlay) {
    const completion = completionOf(score_play)

    score_bank.clear()
    dispatch(completion)
  }

  function halt() {
    const running = playing.value

    playing.value = null
    score_bank.clear()
    if (running) handBack(running.animation, running.targets)
  }

  return { shown, slot_raises }
}
