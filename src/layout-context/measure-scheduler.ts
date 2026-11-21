import { WIDTH_LINES } from '@/utils/width-lines'
import { frameRule, type LayoutAnswer, type Measurement } from './frame-rule'
import type { MeasureCause, SnapshotSink } from './context'
import { createFrameBatch } from './frame-batch'
import { viewportWidth } from './measurers/viewport'

export type MeasureScheduler = {
  onMeasure: (measurement: Measurement, cause?: MeasureCause) => void
  onSnapshot: SnapshotSink
  cancel: () => void
}

export type MeasureApplied = (
  measurement: Measurement,
  answer: LayoutAnswer,
  cause?: MeasureCause
) => void

type Report = { measurement: Measurement; cause?: MeasureCause; on_applied?: () => void }

export function createMeasureScheduler(on_apply: MeasureApplied): MeasureScheduler {
  let has_reported = false
  let held: Report | undefined

  function apply({ measurement, cause, on_applied }: Report) {
    const answer = frameRule(measurement, WIDTH_LINES)

    on_apply(measurement, answer, cause)
    on_applied?.()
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
    if (viewportWidth() === report.measurement.width) {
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

  function onSnapshot(
    measurement: Measurement,
    cause: MeasureCause | undefined,
    on_applied: () => void
  ) {
    const report = { measurement, cause, on_applied }

    if (cause === 'rotation' || held) return hold(report)

    has_reported = true
    batch.cancel()
    apply(report)
  }

  function cancel() {
    window.removeEventListener('resize', release)
    held = undefined
    batch.cancel()
  }

  return { onMeasure, onSnapshot, cancel }
}
