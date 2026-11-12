import type { ShallowRef } from 'vue'
import { WIDTH_LINES } from '@/utils/width-lines'
import { frameRule, isSameAnswer, type LayoutAnswer, type Measurement } from './frame-rule'

export type MeasureScheduler = {
  onMeasure: (measurement: Measurement) => void
  cancel: () => void
}

export function createMeasureScheduler(answer: ShallowRef<LayoutAnswer | null>): MeasureScheduler {
  let has_reported = false
  let frame_id: number | undefined
  let pending: Measurement | undefined

  function apply(measurement: Measurement) {
    const next = frameRule(measurement, WIDTH_LINES)

    if (isSameAnswer(answer.value, next)) return

    answer.value = next
  }

  function flush() {
    frame_id = undefined
    if (pending) apply(pending)
    pending = undefined
  }

  function onMeasure(measurement: Measurement) {
    if (!has_reported) {
      has_reported = true
      apply(measurement)
      return
    }

    pending = measurement
    frame_id ??= requestAnimationFrame(flush)
  }

  function cancel() {
    if (frame_id !== undefined) cancelAnimationFrame(frame_id)
    frame_id = undefined
    pending = undefined
  }

  return { onMeasure, cancel }
}
