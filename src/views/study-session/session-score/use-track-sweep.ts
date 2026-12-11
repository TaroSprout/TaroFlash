import type { gsap } from 'gsap'
import { onBeforeUnmount } from 'vue'
import {
  hideTrack,
  placeTrack,
  sweepTrack,
  type SweepFill,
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

  onBeforeUnmount(cancel)

  function hide() {
    const fill_els = fills().map((fill) => fill.el)
    const mark_els = markEls()

    hidden = true
    hideTrack(fill_els, mark_els)
  }

  function sweep(): Promise<void> {
    const sweep_fills = fills()
    const sweep_marks = marks()

    running = sweepTrack(sweep_fills, sweep_marks)
    hidden = false

    return settled(running)
  }

  function cancel() {
    if (!hidden && !running) return

    const sweep_fills = fills()
    const mark_els = markEls()

    running?.kill()
    running = undefined
    hidden = false
    placeTrack(sweep_fills, mark_els)
  }

  function markEls(): HTMLElement[] {
    return marks().map((mark) => mark.el)
  }

  return { hide, sweep, cancel }
}
