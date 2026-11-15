import { computed, shallowRef, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import type { Insets, LayoutAnswer, Measurement } from './frame-rule'
import { createMeasureScheduler } from './measure-scheduler'
import { createChipScheduler } from './chip-scheduler'
import { createFrameBatch } from './frame-batch'
import { dockGeometry, type DockGeometry, type Viewport } from './dock-geometry'
import { createNativeMeasurer } from './measurers/native'
import { createWebMeasurer } from './measurers/web'
import { viewportHeight } from './measurers/viewport'
import { runtime } from '@/platform/runtime'
import { bottomChromeCover } from '@/platform/safe-area'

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

type Measured = { insets: Insets; viewport: Viewport }

type DockGeometryState = {
  current: DockGeometry | null
  previous: DockGeometry | null
}

type LayoutContext = {
  answer: ShallowRef<LayoutAnswer | null>
  status_chip: ShallowRef<StatusChip | null>
  dock_geometry: ComputedRef<DockGeometryState>
  measurer: Measurer
  cancel: () => void
}

let context: LayoutContext | null = null

export function pickMeasurer(): Measurer {
  if (runtime() === 'app') return createNativeMeasurer()

  return createWebMeasurer()
}

function measuredOf(measurement: Measurement): Measured {
  const height = viewportHeight()

  return { insets: measurement.insets, viewport: { width: measurement.width, height } }
}

function isSameGeometry(previous: DockGeometry, next: DockGeometry): boolean {
  const keys = Object.keys(next) as (keyof DockGeometry)[]

  return keys.every((key) => previous[key] === next[key])
}

function createCoverInput(is_bottom_covered: ShallowRef<boolean>) {
  let has_reported = false

  function apply(is_covered: boolean) {
    is_bottom_covered.value = is_covered
  }

  const batch = createFrameBatch(apply)

  function onCover(is_covered: boolean) {
    if (has_reported) return batch.queue(is_covered)

    has_reported = true
    apply(is_covered)
  }

  const stop = bottomChromeCover(onCover)

  function cancel() {
    stop()
    batch.cancel()
  }

  return { cancel }
}

function createDockGeometry(
  answer: ShallowRef<LayoutAnswer | null>,
  measured: ShallowRef<Measured | null>,
  status_chip: ShallowRef<StatusChip | null>,
  is_bottom_covered: ShallowRef<boolean>
): ComputedRef<DockGeometryState> {
  return computed((last?: DockGeometryState) => {
    const outgoing = last?.current ?? null

    if (!answer.value || !measured.value) return { current: null, previous: outgoing }

    const current = dockGeometry({
      answer: answer.value,
      insets: measured.value.insets,
      viewport: measured.value.viewport,
      status_chip: status_chip.value,
      is_bottom_covered: is_bottom_covered.value
    })

    if (last && outgoing && isSameGeometry(outgoing, current)) return last

    return { current, previous: outgoing }
  })
}

export function createLayoutContext(measurer: Measurer): void {
  const answer = shallowRef<LayoutAnswer | null>(null)
  const measured = shallowRef<Measured | null>(null)
  const status_chip = shallowRef<StatusChip | null>(null)
  const is_bottom_covered = shallowRef(false)

  const scheduler = createMeasureScheduler(answer, (measurement) => {
    measured.value = measuredOf(measurement)
  })
  const chip_scheduler = createChipScheduler(status_chip)
  const cover_input = createCoverInput(is_bottom_covered)
  const dock_geometry = createDockGeometry(answer, measured, status_chip, is_bottom_covered)

  function cancel() {
    scheduler.cancel()
    chip_scheduler.cancel()
    cover_input.cancel()
  }

  context?.measurer.stop()
  context?.cancel()
  context = { answer, status_chip, dock_geometry, measurer, cancel }
  measurer.start(scheduler.onMeasure, chip_scheduler.onChip)
}

function activeContext(caller: string): LayoutContext {
  if (!context) throw new Error(`${caller}: createLayoutContext has not run`)

  return context
}

export function useLayoutContext(): {
  answer: Readonly<Ref<LayoutAnswer | null>>
  status_chip: Readonly<Ref<StatusChip | null>>
} {
  const { answer, status_chip } = activeContext('useLayoutContext')

  return { answer, status_chip }
}

export function useDockGeometry(): {
  geometry: Readonly<Ref<DockGeometry | null>>
  previous: Readonly<Ref<DockGeometry | null>>
} {
  const { dock_geometry } = activeContext('useDockGeometry')

  return {
    geometry: computed(() => dock_geometry.value.current),
    previous: computed(() => dock_geometry.value.previous)
  }
}
