import {
  createFinishContext,
  defaultCanvas,
  type CanvasFactory,
  type EngineStatus
} from './context'
import { createScheduler, type FrameHost } from './scheduler'
import { clamp01 } from './timing'
import {
  createRecord,
  refreshTokens,
  releaseCanvases,
  type SurfaceInput,
  type SurfaceRecord
} from './surface'
import { warmPrograms } from './warmup'
import type { FinishName } from './finishes'

export { BLEND_CLASSES, FINISHES, fallbackAt, finishPasses, sweepStyle } from './finishes'
export type {
  FallbackLayer,
  FallbackPlace,
  FinishBlend,
  FinishName,
  FinishPass,
  FinishRender,
  FinishSpec,
  FinishTone,
  LightPass
} from './finishes'
export type { EngineStatus } from './context'
export type { SurfaceCanvases, SurfaceInput } from './surface'

export type FinishHost = FrameHost & { createCanvas: CanvasFactory }

export type FinishEngineOptions = {
  live: number
  resident: number
  reduced_motion: boolean
  host: FinishHost
}

export type FinishSurface = {
  point: (x: number, y: number) => void
  release: () => void
  sweep: (on: boolean) => void
  refresh: () => void
  dispose: () => void
}

const DEFAULT_HOST: FinishHost = {
  requestFrame: (callback) => requestAnimationFrame(callback),
  cancelFrame: (id) => cancelAnimationFrame(id),
  createCanvas: defaultCanvas
}

const options: FinishEngineOptions = {
  live: 4,
  resident: 24,
  reduced_motion: false,
  host: DEFAULT_HOST
}

const surfaces = new Set<SurfaceRecord>()
const listeners = new Set<(status: EngineStatus) => void>()
let theme_observer: MutationObserver | null = null
let holds = 0
let cancel_warm: (() => void) | null = null

const scheduler = createScheduler({
  host: () => options.host,
  live: () => options.live,
  reduced: () => options.reduced_motion,
  context: () => manager.acquire(),
  onFailed: fail
})

let manager = createManager()

function createManager() {
  return createFinishContext((offscreen) => options.host.createCanvas(offscreen), {
    onStatus: broadcast
  })
}

function broadcast(status: EngineStatus) {
  listeners.forEach((listener) => listener(status))

  if (status === 'ready') surfaces.forEach(wake)
  if (status === 'disabled') surfaces.forEach(fail)
}

function wake(record: SurfaceRecord) {
  if (scheduler.isAwake(record)) return

  if (!refreshTokens(record)) return fail(record)

  scheduler.wake(record)
}

function rethemeAll() {
  surfaces.forEach(refreshAndWake)
}

function refreshAndWake(record: SurfaceRecord) {
  if (!refreshTokens(record)) return fail(record)

  scheduler.wake(record)
}

function wakeAll() {
  surfaces.forEach(wake)
}

function attachGlobals() {
  if (theme_observer) return

  window.addEventListener('resize', wakeAll)
  theme_observer = new MutationObserver(rethemeAll)
  theme_observer.observe(document.documentElement, { attributeFilter: ['data-mode'] })
}

function detachGlobals() {
  window.removeEventListener('resize', wakeAll)
  theme_observer?.disconnect()
  theme_observer = null
}

function remove(record: SurfaceRecord) {
  if (!surfaces.delete(record)) return false

  scheduler.sleep(record)

  if (surfaces.size > 0) return true

  detachGlobals()
  scheduler.halt()
  if (holds === 0) manager.idle()

  return true
}

function fail(record: SurfaceRecord) {
  if (remove(record)) record.onFallback?.()
}

function handleOf(record: SurfaceRecord): FinishSurface {
  const live = () => surfaces.has(record) && !options.reduced_motion

  return {
    point(x, y) {
      record.pointer = { x: clamp01(x), y: clamp01(y), engaged: true }
      if (live()) wake(record)
    },
    release() {
      record.pointer = { x: 0.5, y: 0.5, engaged: false }
      if (live()) wake(record)
    },
    sweep(on) {
      if (record.sweep.on === on) return

      record.sweep = { on, started: null }
      if (surfaces.has(record)) wake(record)
    },
    refresh: () => surfaces.has(record) && refreshAndWake(record),
    dispose() {
      remove(record)
      releaseCanvases(record)
    }
  }
}

export function configureFinishEngine(next: Partial<FinishEngineOptions>) {
  const host_changed = next.host !== undefined && next.host !== options.host
  const motion_changed =
    next.reduced_motion !== undefined && next.reduced_motion !== options.reduced_motion

  Object.assign(options, next)

  if (host_changed) resetEngine()
  if (motion_changed) wakeAll()
}

function resetEngine() {
  stopWarm()
  surfaces.forEach(fail)
  scheduler.halt()
  manager.teardown()
  manager = createManager()
}

export function finishEngineAvailable() {
  return options.resident > 0 && manager.available()
}

export function finishEngineStatus() {
  return manager.status()
}

export function onEngineStatus(listener: (status: EngineStatus) => void) {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

export function createSurface(input: SurfaceInput): FinishSurface | null {
  if (surfaces.size >= options.resident || !finishEngineAvailable()) return null

  const context = manager.acquire()
  const record = context ? createRecord(input, context.transfer) : null

  if (!record) return null

  surfaces.add(record)
  manager.busy()
  attachGlobals()
  scheduler.wake(record)

  return handleOf(record)
}

function stopWarm() {
  cancel_warm?.()
  cancel_warm = null
}

function releaseHold() {
  holds -= 1

  if (holds > 0) return

  stopWarm()
  if (surfaces.size === 0) manager.idle()
}

export function holdFinishEngine(finishes: readonly FinishName[]) {
  let held = finishEngineAvailable()

  if (!held) return () => {}

  holds += 1
  manager.busy()
  stopWarm()
  cancel_warm = warmPrograms(finishes, {
    host: options.host,
    renderer: () => manager.acquire()?.renderer ?? null
  })

  return () => {
    if (held) releaseHold()
    held = false
  }
}
