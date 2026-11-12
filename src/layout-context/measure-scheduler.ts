import type { ShallowRef } from 'vue'
import { WIDTH_LINES } from '@/utils/width-lines'
import { frameRule, isSameAnswer, type LayoutAnswer, type Measurement } from './frame-rule'
import type { MeasureCause } from './context'

export type MeasureScheduler = {
  onMeasure: (measurement: Measurement, cause?: MeasureCause) => void
  cancel: () => void
}

export function createMeasureScheduler(answer: ShallowRef<LayoutAnswer | null>): MeasureScheduler {
  let has_reported = false
  let frame_id: number | undefined
  let pending: Measurement | undefined
  let held: Measurement | undefined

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

  function cancelFrame() {
    if (frame_id !== undefined) cancelAnimationFrame(frame_id)
    frame_id = undefined
    pending = undefined
  }

  function release() {
    const measurement = held

    window.removeEventListener('resize', release)
    held = undefined
    cancelFrame()

    if (measurement) apply(measurement)
  }

  function hold(measurement: Measurement) {
    if (window.innerWidth === measurement.width) {
      held = measurement
      return release()
    }

    if (!held) window.addEventListener('resize', release)

    held = measurement
    cancelFrame()
  }

  function onMeasure(measurement: Measurement, cause?: MeasureCause) {
    if (!has_reported) {
      has_reported = true
      apply(measurement)
      return
    }

    if (cause === 'rotation' || held) return hold(measurement)

    pending = measurement
    frame_id ??= requestAnimationFrame(flush)
  }

  function cancel() {
    window.removeEventListener('resize', release)
    held = undefined
    cancelFrame()
  }

  return { onMeasure, cancel }
}
