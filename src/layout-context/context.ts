import { shallowRef, type Ref, type ShallowRef } from 'vue'
import type { LayoutAnswer, Measurement } from './frame-rule'
import { createMeasureScheduler } from './measure-scheduler'
import { createWebMeasurer } from './measurers/web'

export type Measurer = {
  start: (on_measure: (measurement: Measurement) => void) => void
  stop: () => void
}

type LayoutContext = {
  answer: ShallowRef<LayoutAnswer | null>
  measurer: Measurer
  cancel: () => void
}

let context: LayoutContext | null = null

export function pickMeasurer(): Measurer {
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
