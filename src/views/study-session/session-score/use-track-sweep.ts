import type { gsap } from 'gsap'
import { onBeforeUnmount, readonly, ref } from 'vue'
import {
  hideTrack,
  placeTrack,
  sweepTrack,
  type SweepFill,
  type SweepHooks,
  type SweepMark
} from '@/utils/animations/score-track'
import { settled } from '@/utils/motion/interrupt'

type TrackSweepTargets = {
  fills: () => SweepFill[]
  marks: () => SweepMark[]
}

export function useTrackSweep({ fills, marks }: TrackSweepTargets) {
  let hidden = false
  let running: gsap.core.Timeline | undefined
  const is_playing = ref(false)

  onBeforeUnmount(cancel)

  function hide() {
    const fill_els = fills().map((fill) => fill.el)
    const mark_els = markEls()

    hidden = true
    is_playing.value = true
    hideTrack(fill_els, mark_els)
  }

  function sweep(onMilestone?: SweepHooks['onMilestone']): Promise<void> {
    const sweep_fills = fills()
    const sweep_marks = marks()

    running = sweepTrack(sweep_fills, sweep_marks, { onLand: land, onMilestone })
    hidden = false
    is_playing.value = true

    return settled(running)
  }

  function cancel() {
    if (!hidden && !running) return

    running?.kill()
    land()
  }

  function land() {
    const sweep_fills = fills()
    const sweep_marks = marks()

    running = undefined
    hidden = false
    is_playing.value = false
    placeTrack(sweep_fills, sweep_marks)
  }

  function markEls(): HTMLElement[] {
    return marks().map((mark) => mark.el)
  }

  return { hide, sweep, cancel, is_playing: readonly(is_playing) }
}
