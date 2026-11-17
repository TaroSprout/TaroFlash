import { didPaint, getSnapshot, listenToLayoutPlugin } from '@/platform/layout'
import type { Insets, Measurement } from '../frame-rule'
import type {
  ChipSink,
  MeasureCause,
  MeasureSink,
  Measurer,
  SnapshotSink,
  StatusChip
} from '../context'
import { createWebMeasurer } from './web'

export type NativeReport = Measurement & { status_chip?: StatusChip }

type NativeDelivery = {
  revision: number
  report: NativeReport
  cause?: MeasureCause
  duration: number
}

declare global {
  interface Window {
    __LAYOUT_START__?: unknown
  }
}

const PLUGIN_SILENCE_MS = 1000

const INSET_EDGES = ['top', 'right', 'bottom', 'left'] as const

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function parseInsets(value: unknown): Insets | undefined {
  if (typeof value !== 'object' || value === null) return undefined

  const record = value as Record<string, unknown>

  if (!INSET_EDGES.every((edge) => isFiniteNumber(record[edge]))) return undefined

  return {
    top: record.top as number,
    right: record.right as number,
    bottom: record.bottom as number,
    left: record.left as number
  }
}

function isPositiveNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0
}

export function parseStatusChip(value: unknown): StatusChip | undefined {
  if (typeof value !== 'object' || value === null) return undefined

  const { x, y, width, height, axis_x } = value as Record<string, unknown>

  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return undefined
  if (!isPositiveNumber(width) || !isPositiveNumber(height)) return undefined

  const chip: StatusChip = { x, y, width, height }

  if (isFiniteNumber(axis_x)) chip.axis_x = axis_x

  return chip
}

export function parseReport(value: unknown): NativeReport | undefined {
  if (typeof value !== 'object' || value === null) return undefined

  const { width, insets, status_chip, viewport_height } = value as Record<string, unknown>

  if (!isFiniteNumber(width) || width <= 0) return undefined

  const parsed_insets = parseInsets(insets)

  if (!parsed_insets) return undefined

  const chip = parseStatusChip(status_chip)

  return {
    width,
    insets: parsed_insets,
    ...(isPositiveNumber(viewport_height) && { viewport_height }),
    ...(chip && { status_chip: chip })
  }
}

function parseDelivery(value: unknown): NativeDelivery | undefined {
  if (typeof value !== 'object' || value === null) return undefined

  const { revision, snapshot, cause, duration } = value as Record<string, unknown>

  if (!isFiniteNumber(revision)) return undefined

  const report = parseReport(snapshot)

  if (!report) return undefined

  return {
    revision,
    report,
    cause: cause === 'rotation' ? 'rotation' : undefined,
    duration: isPositiveNumber(duration) ? duration : 0
  }
}

function readLayoutStart(): NativeDelivery | undefined {
  return parseDelivery(window.__LAYOUT_START__)
}

function onParsedDelivery(apply: (delivery: NativeDelivery) => void) {
  return (message: unknown) => {
    const delivery = parseDelivery(message)

    if (delivery) apply(delivery)
  }
}

function createPaintAnnouncer() {
  let frames = new Set<number>()
  let is_open = false
  let held_revision: number | undefined

  function schedule(revision: number) {
    const frame = requestAnimationFrame(() => {
      frames.delete(frame)
      didPaint({ revision })
    })

    frames.add(frame)
  }

  function announce(revision: number) {
    if (is_open) return schedule(revision)

    held_revision = Math.max(held_revision ?? revision, revision)
  }

  function open() {
    if (is_open) return

    is_open = true

    if (held_revision === undefined) return

    schedule(held_revision)
    held_revision = undefined
  }

  function cancel() {
    for (const frame of frames) cancelAnimationFrame(frame)

    frames = new Set()
  }

  return { announce, open, cancel }
}

export function createNativeMeasurer(): Measurer {
  const fallback = createWebMeasurer()
  let report: MeasureSink | undefined
  let sinks: { chip?: ChipSink; snapshot?: SnapshotSink } = {}
  let unlisten: (() => void) | undefined
  let silence_timer: ReturnType<typeof setTimeout> | undefined
  let has_plugin_reported = false
  let is_falling_back = false
  let last_revision: number | undefined
  const paint = createPaintAnnouncer()

  function stopFallback() {
    clearTimeout(silence_timer)
    silence_timer = undefined

    if (!is_falling_back) return

    is_falling_back = false
    fallback.stop()
  }

  function startFallback() {
    silence_timer = undefined

    if (!report || has_plugin_reported) return

    is_falling_back = true
    fallback.start(report)
  }

  function apply(delivery: NativeDelivery) {
    if (!report || !sinks.snapshot) return
    if (last_revision !== undefined && delivery.revision <= last_revision) return

    const { status_chip, ...measurement } = delivery.report

    last_revision = delivery.revision
    has_plugin_reported = true

    stopFallback()

    sinks.chip?.(status_chip ?? null, delivery.duration)
    sinks.snapshot(measurement, delivery.cause, () => paint.announce(delivery.revision))
  }

  const receive = onParsedDelivery(apply)

  function readSnapshot() {
    getSnapshot()
      .then(receive)
      .catch(() => {})
  }

  function start(on_measure: MeasureSink, on_chip?: ChipSink, on_snapshot?: SnapshotSink) {
    report = on_measure
    sinks = { chip: on_chip, snapshot: on_snapshot }

    const layout_start = readLayoutStart()

    if (layout_start) apply(layout_start)

    if (!has_plugin_reported) silence_timer = setTimeout(startFallback, PLUGIN_SILENCE_MS)

    unlisten = listenToLayoutPlugin(receive)
    readSnapshot()
  }

  function stop() {
    report = undefined
    sinks = {}
    last_revision = undefined
    has_plugin_reported = false

    stopFallback()

    paint.cancel()
    unlisten?.()
    unlisten = undefined
  }

  return { start, stop, openPaintGate: paint.open }
}
