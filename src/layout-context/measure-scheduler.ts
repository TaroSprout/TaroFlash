import { WIDTH_LINES } from '@/utils/width-lines'
import { frameRule, type LayoutAnswer, type Measurement } from './frame-rule'
import type { MeasureCause } from './context'
import { createFrameBatch } from './frame-batch'

export type MeasureScheduler = {
  onMeasure: (measurement: Measurement, cause?: MeasureCause) => void
  cancel: () => void
}

export type MeasureApplied = (
  measurement: Measurement,
  answer: LayoutAnswer,
  cause?: MeasureCause
) => void

type Report = { measurement: Measurement; cause?: MeasureCause }

export function createMeasureScheduler(on_apply: MeasureApplied): MeasureScheduler {
  let has_reported = false
  let held: Report | undefined

  function apply({ measurement, cause }: Report) {
    const answer = frameRule(measurement, WIDTH_LINES)

    on_apply(measurement, answer, cause)
  }

  const batch = createFrameBatch(apply)

  function release() {
    const report = held

    window.removeEventListener('resize', release)
    held = undefined
    batch.cancel()

    if (report) apply(report)
  }

  function hold(report: Report) {
    if (window.innerWidth === report.measurement.width) {
      held = report
      return release()
    }

    if (!held) window.addEventListener('resize', release)

    held = report
    batch.cancel()
  }

  function onMeasure(measurement: Measurement, cause?: MeasureCause) {
    const report = { measurement, cause }

    if (!has_reported) {
      has_reported = true
      apply(report)
      return
    }

    if (cause === 'rotation' || held) return hold(report)

    batch.queue(report)
  }

  function cancel() {
    window.removeEventListener('resize', release)
    held = undefined
    batch.cancel()
  }

  return { onMeasure, cancel }
}
