import { computed, nextTick, shallowRef, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import type { Router } from 'vue-router'
import {
  isSameAnswer,
  type DockLane,
  type Insets,
  type LayoutAnswer,
  type Measurement
} from './frame-rule'
import { createMeasureScheduler, type MeasureApplied } from './measure-scheduler'
import { createFrameBatch } from './frame-batch'
import type { DockGeometry, Viewport } from './dock-geometry'
import { createDockGeometry, type DockGeometryState } from './dock-geometry-state'
import { createNativeMeasurer } from './measurers/native'
import { createWebMeasurer } from './measurers/web'
import { viewportHeight } from './measurers/viewport'
import { runtime } from '@/platform/runtime'
import { bottomChromeCover } from '@/platform/safe-area'
import { hasSameValues } from '@/utils/object'
import { nextFrame } from '@/utils/next-frame'

export type MeasureCause = 'rotation'

export type StatusChip = {
  x: number
  y: number
  width: number
  height: number
  axis_x?: number
}

export type MeasureSink = (measurement: Measurement, cause?: MeasureCause) => void

export type SnapshotSink = (
  measurement: Measurement,
  cause: MeasureCause | undefined,
  on_applied: () => void
) => void

export type ChipSink = (chip: StatusChip | null, duration: number) => void

export type Measurer = {
  start: (on_measure: MeasureSink, on_chip?: ChipSink, on_snapshot?: SnapshotSink) => void
  stop: () => void
  openPaintGate?: () => void
}

type Measured = { insets: Insets; viewport: Viewport }

export type Layout = {
  answer: LayoutAnswer
  measured: Measured
}

type LayoutContext = {
  answer: ShallowRef<LayoutAnswer | null>
  layout: ShallowRef<Layout | null>
  status_chip: ShallowRef<StatusChip | null>
  chip_duration: ShallowRef<number>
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
  const height = measurement.viewport_height ?? viewportHeight()

  return { insets: measurement.insets, viewport: { width: measurement.width, height } }
}

const INSET_KEYS = ['top', 'right', 'bottom', 'left'] as const

const VIEWPORT_KEYS = ['width', 'height'] as const

function isSameMeasured(previous: Measured, next: Measured): boolean {
  if (!hasSameValues(previous.insets, next.insets, INSET_KEYS)) return false

  return hasSameValues(previous.viewport, next.viewport, VIEWPORT_KEYS)
}

const CHIP_KEYS = ['x', 'y', 'width', 'height', 'axis_x'] as const

function isSameChip(previous: StatusChip | null, next: StatusChip | null): boolean {
  if (!previous || !next) return previous === next

  return hasSameValues(previous, next, CHIP_KEYS)
}

function createChipInput(
  status_chip: ShallowRef<StatusChip | null>,
  chip_duration: ShallowRef<number>
): ChipSink {
  return (chip, duration) => {
    chip_duration.value = duration

    if (isSameChip(status_chip.value, chip)) return

    status_chip.value = chip
  }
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

function createLayoutInput(
  answer: ShallowRef<LayoutAnswer | null>,
  layout: ShallowRef<Layout | null>
): MeasureApplied {
  return (measurement, next, cause) => {
    const measured = measuredOf(measurement)
    const is_rotation = cause === 'rotation'
    const is_same_answer = isSameAnswer(answer.value, next)
    const current = layout.value

    if (current && !is_rotation && is_same_answer && isSameMeasured(current.measured, measured)) {
      return
    }

    const resolved = is_same_answer && answer.value ? answer.value : next

    layout.value = { answer: resolved, measured }
    answer.value = resolved
  }
}

export function createLayoutContext(measurer: Measurer): void {
  const answer = shallowRef<LayoutAnswer | null>(null)
  const layout = shallowRef<Layout | null>(null)
  const status_chip = shallowRef<StatusChip | null>(null)
  const is_bottom_covered = shallowRef(false)
  const chip_duration = shallowRef(0)

  const on_chip = createChipInput(status_chip, chip_duration)
  const on_layout = createLayoutInput(answer, layout)
  const scheduler = createMeasureScheduler(on_layout)
  const cover_input = createCoverInput(is_bottom_covered)
  const dock_geometry = createDockGeometry({
    layout,
    status_chip,
    chip_duration,
    is_bottom_covered
  })

  function cancel() {
    scheduler.cancel()
    cover_input.cancel()
  }

  context?.measurer.stop()
  context?.cancel()
  context = { answer, layout, status_chip, chip_duration, dock_geometry, measurer, cancel }
  measurer.start(scheduler.onMeasure, on_chip, scheduler.onSnapshot)
}

export function openPaintGate(): void {
  context?.measurer.openPaintGate?.()
}

export async function openPaintGateAfterFirstRender(router?: Router): Promise<void> {
  try {
    await router?.isReady()
  } catch {}

  await nextTick()
  await nextFrame()
  openPaintGate()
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

export function useSafeInsets(): Readonly<Ref<Insets | null>> {
  return computed(() => context?.layout.value?.measured.insets ?? null)
}

export function useDockLane(): Readonly<Ref<DockLane | null>> {
  return computed(() => context?.answer.value?.dock_lane ?? null)
}

export function useViewport(): Readonly<Ref<Viewport | null>> {
  const { layout } = activeContext('useViewport')

  return computed(() => layout.value?.measured.viewport ?? null)
}
