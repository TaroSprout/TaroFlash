import { shallowRef, type Ref, type ShallowRef } from 'vue'
import type { LayoutAnswer, Measurement } from './frame-rule'
import { createMeasureScheduler } from './measure-scheduler'
import { createChipScheduler } from './chip-scheduler'
import { createNativeMeasurer } from './measurers/native'
import { createWebMeasurer } from './measurers/web'
import { runtime } from '@/platform/runtime'

export type MeasureCause = 'rotation'

export type StatusChip = {
  x: number
  y: number
  width: number
  height: number
  duration?: number
}

export type MeasureSink = (measurement: Measurement, cause?: MeasureCause) => void

export type ChipSink = (chip: StatusChip | null) => void

export type Measurer = {
  start: (on_measure: MeasureSink, on_chip?: ChipSink) => void
  stop: () => void
}

type LayoutContext = {
  answer: ShallowRef<LayoutAnswer | null>
  status_chip: ShallowRef<StatusChip | null>
  measurer: Measurer
  cancel: () => void
}

let context: LayoutContext | null = null

export function pickMeasurer(): Measurer {
  if (runtime() === 'app') return createNativeMeasurer()

  return createWebMeasurer()
}

export function createLayoutContext(measurer: Measurer): void {
  const answer = shallowRef<LayoutAnswer | null>(null)
  const status_chip = shallowRef<StatusChip | null>(null)
  const scheduler = createMeasureScheduler(answer)
  const chip_scheduler = createChipScheduler(status_chip)

  function cancel() {
    scheduler.cancel()
    chip_scheduler.cancel()
  }

  context?.measurer.stop()
  context?.cancel()
  context = { answer, status_chip, measurer, cancel }
  measurer.start(scheduler.onMeasure, chip_scheduler.onChip)
}

export function useLayoutContext(): {
  answer: Readonly<Ref<LayoutAnswer | null>>
  status_chip: Readonly<Ref<StatusChip | null>>
} {
  if (!context) throw new Error('useLayoutContext: createLayoutContext has not run')

  return { answer: context.answer, status_chip: context.status_chip }
}
