import type { gsap } from 'gsap'
import { onBeforeUnmount, readonly, ref } from 'vue'
import {
  hideTrack,
  placeTrack,
  sweepTrack,
  type SweepFill,
  type SweepHooks,
  type SweepMark,
  type SweepView
} from '@/utils/animations/score-track'
import { settled } from '@/utils/motion/interrupt'

type TrackSweepTargets = {
  fills: () => SweepFill[]
  marks: () => SweepMark[]
  view: () => SweepView
}

export function useTrackSweep({ fills, marks, view }: TrackSweepTargets) {
  let hidden = false
  let running: gsap.core.Timeline | undefined
  const is_playing = ref(false)

  onBeforeUnmount(cancel)

  function hide() {
    const fill_els = fills().map((fill) => fill.el)
    const mark_els = markEls()
    const hidden_view = view()

    hidden = true
    is_playing.value = true
    hideTrack(fill_els, mark_els, hidden_view)
  }

  function sweep(onStop?: SweepHooks['onStop']): Promise<void> {
    const sweep_fills = fills()
    const sweep_marks = marks()
    const sweep_view = view()

    const track = { fills: sweep_fills, marks: sweep_marks, view: sweep_view }

    running = sweepTrack(track, { onLand: land, onStop })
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
    const sweep_view = view()

    running = undefined
    hidden = false
    is_playing.value = false
    placeTrack({ fills: sweep_fills, marks: sweep_marks, view: sweep_view })
  }

  function markEls(): HTMLElement[] {
    return marks().map((mark) => mark.el)
  }

  return { hide, sweep, cancel, is_playing: readonly(is_playing) }
}
