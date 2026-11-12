import { shallowRef, type Ref, type ShallowRef } from 'vue'
import type { LayoutAnswer, Measurement } from './frame-rule'
import { createMeasureScheduler } from './measure-scheduler'
import { createNativeMeasurer } from './measurers/native'
import { createWebMeasurer } from './measurers/web'
import { runtime } from '@/platform/runtime'

export type MeasureCause = 'rotation'

export type Measurer = {
  start: (on_measure: (measurement: Measurement, cause?: MeasureCause) => void) => void
  stop: () => void
}

type LayoutContext = {
  answer: ShallowRef<LayoutAnswer | null>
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
  const scheduler = createMeasureScheduler(answer)

  context?.measurer.stop()
  context?.cancel()
  context = { answer, measurer, cancel: scheduler.cancel }
  measurer.start(scheduler.onMeasure)
}

export function useLayoutContext(): { answer: Readonly<Ref<LayoutAnswer | null>> } {
  if (!context) throw new Error('useLayoutContext: createLayoutContext has not run')

  return { answer: context.answer }
}
