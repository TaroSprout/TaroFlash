import type { ShallowRef } from 'vue'
import { WIDTH_LINES } from '@/utils/width-lines'
import { frameRule, isSameAnswer, type LayoutAnswer, type Measurement } from './frame-rule'
import type { MeasureCause } from './context'
import { createFrameBatch } from './frame-batch'

export type MeasureScheduler = {
  onMeasure: (measurement: Measurement, cause?: MeasureCause) => void
  cancel: () => void
}

export type MeasureApplied = (measurement: Measurement) => void

export function createMeasureScheduler(
  answer: ShallowRef<LayoutAnswer | null>,
  on_apply: MeasureApplied
): MeasureScheduler {
  let has_reported = false
  let held: Measurement | undefined

  function apply(measurement: Measurement) {
    const next = frameRule(measurement, WIDTH_LINES)

    on_apply(measurement)

    if (isSameAnswer(answer.value, next)) return

    answer.value = next
  }

  const batch = createFrameBatch(apply)

  function release() {
    const measurement = held

    window.removeEventListener('resize', release)
    held = undefined
    batch.cancel()

    if (measurement) apply(measurement)
  }

  function hold(measurement: Measurement) {
    if (window.innerWidth === measurement.width) {
      held = measurement
      return release()
    }

    if (!held) window.addEventListener('resize', release)

    held = measurement
    batch.cancel()
  }

  function onMeasure(measurement: Measurement, cause?: MeasureCause) {
    if (!has_reported) {
      has_reported = true
      apply(measurement)
      return
    }

    if (cause === 'rotation' || held) return hold(measurement)

    batch.queue(measurement)
  }

  function cancel() {
    window.removeEventListener('resize', release)
    held = undefined
    batch.cancel()
  }

  return { onMeasure, cancel }
}
