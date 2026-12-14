import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import type { RoundStanding } from '@/composables/study-session'
import { useMotionStore } from '@/stores/motion'
import { handBack } from '@/utils/motion/interrupt'
import type { BankPlay } from '../machine/screen-effects'
import type { ScoreMotion } from './score-motion'
import { useStudySessionContext } from './study-session-context'
import { completionOf, type ScoreHeaderHandle } from './use-study-session'
import { useScoreBank, type BankMotion } from './use-score-bank'
import { useTargetCelebration } from './use-target-celebration'

type HeaderScoreTargets = {
  points: () => HTMLElement | undefined
  fortune: () => HTMLElement | undefined
  mark: () => HTMLElement | undefined
  track: () => HTMLElement | undefined
}

export function useHeaderScoreMotion(targets: HeaderScoreTargets) {
  const { view, dispatch, handles } = useStudySessionContext()
  const { score_beat, standing } = view
  const motion = useMotionStore()
  const celebration = useTargetCelebration(targets)
  const score_bank = useScoreBank(targets, celebration.onShift)
  const playing = shallowRef<ScoreMotion | null>(null)
  const header: ScoreHeaderHandle = { play }

  const shown = computed<RoundStanding>(() => score_bank.counting.value ?? score_beat.value.shown)

  const target = computed(() => standing.value?.target ?? 0)

  const score = computed(() => Math.floor(shown.value.score))

  const reached = computed(() => shown.value.reached)

  onMounted(() => handles.registerScoreHeader(header))

  onBeforeUnmount(() => handles.unregisterScoreHeader(header))

  function play(bank_play: BankPlay) {
    const from = shown.value

    halt()

    const started = motion.quiet ? null : bank(from, bank_play)

    if (!started) return completeAtOnce(bank_play)

    finishWhenCounted(started, bank_play)
  }

  function bank(from: RoundStanding, { to, firings }: BankPlay): BankMotion | null {
    const slots = handles.fireLoadout(firings)

    return score_bank.bank({ from, to, slots })
  }

  function completeAtOnce(bank_play: BankPlay) {
    if (bank_play.crosses_target) celebration.chime()

    complete(bank_play)
  }

  function finishWhenCounted(started: BankMotion, bank_play: BankPlay) {
    const live = () => playing.value === started
    const celebrated = bank_play.crosses_target
      ? celebration.celebrateOnReach(started.counted, live)
      : Promise.resolve()

    playing.value = started
    void Promise.all([started.counted, celebrated]).then(() => {
      if (!live()) return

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
    celebration.halt()
    if (running) handBack(running.animation, running.targets)
  }

  return { shown, target, score, reached, sparks: celebration.sparks }
}
