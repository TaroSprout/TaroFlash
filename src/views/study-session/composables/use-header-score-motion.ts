import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { useMotionStore } from '@/stores/motion'
import { handBack } from '@/utils/motion/interrupt'
import type { BankPlay, ScoreShown } from '../machine/screen-effects'
import type { ScoreMotion } from './score-motion'
import { useStudySessionContext } from './study-session-context'
import { completionOf, type ScoreHeaderHandle } from './use-study-session'
import { useScoreBank, type BankMotion } from './use-score-bank'

type HeaderScoreTargets = {
  points: () => HTMLElement | undefined
  fortune: () => HTMLElement | undefined
}

export function useHeaderScoreMotion(targets: HeaderScoreTargets) {
  const { view, dispatch, handles } = useStudySessionContext()
  const { score_beat } = view
  const motion = useMotionStore()
  const score_bank = useScoreBank(targets)
  const playing = shallowRef<ScoreMotion | null>(null)
  const header: ScoreHeaderHandle = { play }

  const shown = computed<ScoreShown>(() => score_bank.counting.value ?? score_beat.value.shown)

  onMounted(() => handles.registerScoreHeader(header))

  onBeforeUnmount(() => handles.unregisterScoreHeader(header))

  function play(bank_play: BankPlay) {
    const from = shown.value

    halt()

    const started = motion.quiet ? null : bank(from, bank_play)

    if (!started) return complete(bank_play)

    finishWhenCounted(started, bank_play)
  }

  function bank(from: ScoreShown, { to, firings }: BankPlay): BankMotion | null {
    const slots = handles.fireLoadout(firings)

    return score_bank.bank({ from, to, slots })
  }

  function finishWhenCounted(started: BankMotion, bank_play: BankPlay) {
    playing.value = started
    void started.counted.then(() => {
      if (playing.value !== started) return

      playing.value = null
      complete(bank_play)
    })
  }

  function complete(bank_play: BankPlay) {
    const completion = completionOf(bank_play)

    score_bank.clear()
    dispatch(completion)
  }

  function halt() {
    const running = playing.value

    playing.value = null
    score_bank.clear()
    if (running) handBack(running.animation, running.targets)
  }

  return { shown }
}
