import { listenToLayoutPlugin } from '@/platform/layout'
import type { Insets, Measurement } from '../frame-rule'
import type { MeasureCause, Measurer } from '../context'
import { createWebMeasurer } from './web'

declare global {
  interface Window {
    __LAYOUT_START__?: Measurement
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

export function parseReport(value: unknown): Measurement | undefined {
  if (typeof value !== 'object' || value === null) return undefined

  const { width, insets } = value as Record<string, unknown>

  if (!isFiniteNumber(width) || width <= 0) return undefined

  const parsed_insets = parseInsets(insets)

  if (!parsed_insets) return undefined

  return { width, insets: parsed_insets }
}

export function createNativeMeasurer(): Measurer {
  const fallback = createWebMeasurer()
  let report: ((measurement: Measurement, cause?: MeasureCause) => void) | undefined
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
    const measurement = parseReport(message)

    if (!report || !measurement) return

    has_plugin_reported = true
    stopFallback()
    report(measurement, cause)
  }

  function listen() {
    unlisteners = [
      listenToLayoutPlugin('rotate', (message) => onPluginMessage(message, 'rotation')),
      listenToLayoutPlugin('measure', (message) => onPluginMessage(message))
    ]
  }

  function start(on_measure: (measurement: Measurement, cause?: MeasureCause) => void) {
    report = on_measure

    const starting_values = parseReport(window.__LAYOUT_START__)

    if (starting_values) {
      has_plugin_reported = true
      on_measure(starting_values)
    } else {
      silence_timer = setTimeout(startFallback, PLUGIN_SILENCE_MS)
    }

    listen()
  }

  function stop() {
    report = undefined
    stopFallback()

    for (const unlisten of unlisteners) unlisten()

    unlisteners = []
  }

  return { start, stop }
}
