import { listenToLayoutPlugin } from '@/platform/layout'
import type { Insets, Measurement } from '../frame-rule'
import type { MeasureCause, Measurer, StatusChip } from '../context'
import { createWebMeasurer } from './web'

export type NativeReport = Measurement & { status_chip?: StatusChip }

declare global {
  interface Window {
    __LAYOUT_START__?: NativeReport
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

  const { x, y, width, height, duration } = value as Record<string, unknown>

  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return undefined
  if (!isPositiveNumber(width) || !isPositiveNumber(height)) return undefined

  const chip: StatusChip = { x, y, width, height }

  if (isPositiveNumber(duration)) chip.duration = duration

  return chip
}

export function parseReport(value: unknown): NativeReport | undefined {
  if (typeof value !== 'object' || value === null) return undefined

  const { width, insets, status_chip } = value as Record<string, unknown>

  if (!isFiniteNumber(width) || width <= 0) return undefined

  const parsed_insets = parseInsets(insets)

  if (!parsed_insets) return undefined

  const chip = parseStatusChip(status_chip)

  if (!chip) return { width, insets: parsed_insets }

  return { width, insets: parsed_insets, status_chip: chip }
}

function chipOf(value: unknown): StatusChip | null {
  if (typeof value !== 'object' || value === null) return null

  return parseStatusChip((value as Record<string, unknown>).status_chip) ?? null
}

export function createNativeMeasurer(): Measurer {
  const fallback = createWebMeasurer()
  let report: ((measurement: Measurement, cause?: MeasureCause) => void) | undefined
  let report_chip: ((chip: StatusChip | null) => void) | undefined
  let unlisteners: (() => void)[] = []
  let silence_timer: ReturnType<typeof setTimeout> | undefined
  let has_plugin_reported = false
  let is_falling_back = false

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

  function onPluginMessage(message: unknown, cause?: MeasureCause) {
    const parsed = parseReport(message)

    if (!report || !parsed) return

    const { status_chip, ...measurement } = parsed

    has_plugin_reported = true
    stopFallback()
    report(measurement, cause)

    if (cause !== 'rotation') report_chip?.(status_chip ?? null)
  }

  function onChipMessage(message: unknown) {
    if (!report) return

    report_chip?.(chipOf(message))
  }

  function applyStart({ status_chip, ...measurement }: NativeReport) {
    has_plugin_reported = true
    report?.(measurement)
    if (status_chip) report_chip?.(status_chip)
  }

  function listen() {
    unlisteners = [
      listenToLayoutPlugin('rotate', (message) => onPluginMessage(message, 'rotation')),
      listenToLayoutPlugin('measure', (message) => onPluginMessage(message)),
      listenToLayoutPlugin('chip', onChipMessage)
    ]
  }

  function start(
    on_measure: (measurement: Measurement, cause?: MeasureCause) => void,
    on_chip?: (chip: StatusChip | null) => void
  ) {
    report = on_measure
    report_chip = on_chip

    const starting_values = parseReport(window.__LAYOUT_START__)

    if (starting_values) applyStart(starting_values)
    else silence_timer = setTimeout(startFallback, PLUGIN_SILENCE_MS)

    listen()
  }

  function stop() {
    report = undefined
    report_chip = undefined
    stopFallback()

    for (const unlisten of unlisteners) unlisten()

    unlisteners = []
  }

  return { start, stop }
}
