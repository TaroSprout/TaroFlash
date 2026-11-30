import { createFinishContext, type EngineStatus } from './context'
import type { FinishName } from './finishes'
import type { FinishHost, MotionSource } from './host'
import { createScheduler } from './scheduler'
import {
  createRecord,
  refreshTokens,
  releaseCanvases,
  type SurfaceInput,
  type SurfaceRecord
} from './surface'
import { clamp01 } from './timing'
import { warmPrograms } from './warmup'

export type FinishEngineOptions = { host: FinishHost; live: number; resident: number }

export type FinishSurface = {
  point: (x: number, y: number) => void
  release: () => void
  sweep: (on: boolean) => void
  refresh: () => void
  dispose: () => void
}

export type FinishEngine = {
  available: () => boolean
  status: () => EngineStatus
  onStatus: (listener: (status: EngineStatus) => void) => () => void
  createSurface: (input: SurfaceInput) => FinishSurface | null
  hold: (finishes: readonly FinishName[]) => () => void
  destroy: () => void
}

type EngineState = {
  options: FinishEngineOptions
  manager: ReturnType<typeof createFinishContext>
  scheduler: ReturnType<typeof createScheduler>
  surfaces: Set<SurfaceRecord>
  listeners: Set<(status: EngineStatus) => void>
  holds: number
  reduced: boolean
  motion: MotionSource | null
  stopTheme: (() => void) | null
  cancel_warm: (() => void) | null
  wakeAll: () => void
}

function broadcast(state: EngineState, status: EngineStatus) {
  state.listeners.forEach((listener) => listener(status))

  if (status === 'ready') state.surfaces.forEach((record) => wake(state, record))
  if (status === 'disabled') state.surfaces.forEach((record) => fail(state, record))
}

function wake(state: EngineState, record: SurfaceRecord) {
  if (state.scheduler.isAwake(record)) return

  if (!refreshTokens(record)) return fail(state, record)

  state.scheduler.wake(record)
}

function refreshAndWake(state: EngineState, record: SurfaceRecord) {
  if (!refreshTokens(record)) return fail(state, record)

  state.scheduler.wake(record)
}

function rethemeAll(state: EngineState) {
  state.surfaces.forEach((record) => refreshAndWake(state, record))
}

function onMotion(state: EngineState, reduced: boolean) {
  if (state.reduced === reduced) return

  state.reduced = reduced
  state.wakeAll()
}

function subscribe(state: EngineState) {
  const host = state.options.host
  state.manager.busy()

  if (state.stopTheme) return

  state.motion = host.reducedMotion((reduced) => onMotion(state, reduced))
  state.reduced = state.motion.matches()
  state.stopTheme = host.observeTheme(() => rethemeAll(state))
  window.addEventListener('resize', state.wakeAll)
}

function unsubscribe(state: EngineState) {
  window.removeEventListener('resize', state.wakeAll)
  state.stopTheme?.()
  state.stopTheme = null
  state.motion?.stop()
  state.motion = null
}

function settle(state: EngineState) {
  if (state.surfaces.size + state.holds > 0) return

  unsubscribe(state)
  state.scheduler.halt()
  state.manager.idle()
}

function remove(state: EngineState, record: SurfaceRecord) {
  if (!state.surfaces.delete(record)) return false

  state.scheduler.sleep(record)
  settle(state)

  return true
}

function fail(state: EngineState, record: SurfaceRecord) {
  if (remove(state, record)) record.onFallback?.()
}

function handleOf(state: EngineState, record: SurfaceRecord): FinishSurface {
  const attached = () => state.surfaces.has(record)
  const live = () => attached() && !state.reduced

  return {
    point(x, y) {
      record.pointer = { x: clamp01(x), y: clamp01(y), engaged: true }
      if (live()) wake(state, record)
    },
    release() {
      record.pointer = { x: 0.5, y: 0.5, engaged: false }
      if (live()) wake(state, record)
    },
    sweep(on) {
      if (record.sweep.on === on) return

      record.sweep = { on, started: null }
      if (attached()) wake(state, record)
    },
    refresh: () => attached() && refreshAndWake(state, record),
    dispose() {
      remove(state, record)
      releaseCanvases(record)
    }
  }
}

function available(state: EngineState) {
  return state.options.resident > 0 && state.manager.available()
}

function createSurface(state: EngineState, input: SurfaceInput): FinishSurface | null {
  if (state.surfaces.size >= state.options.resident || !available(state)) return null

  const context = state.manager.acquire()
  const record = context ? createRecord(input, context.transfer) : null

  if (!record) return null

  subscribe(state)
  state.surfaces.add(record)
  state.scheduler.wake(record)

  return handleOf(state, record)
}

function stopWarm(state: EngineState) {
  state.cancel_warm?.()
  state.cancel_warm = null
}

function releaseHold(state: EngineState) {
  state.holds -= 1

  if (state.holds === 0) stopWarm(state)

  settle(state)
}

function hold(state: EngineState, finishes: readonly FinishName[]) {
  let held = available(state)

  if (!held) return () => {}

  subscribe(state)
  state.holds += 1
  stopWarm(state)
  state.cancel_warm = warmPrograms(finishes, {
    host: state.options.host,
    renderer: () => state.manager.acquire()?.renderer ?? null
  })

  return () => {
    if (held) releaseHold(state)
    held = false
  }
}

function onStatus(state: EngineState, listener: (status: EngineStatus) => void) {
  state.listeners.add(listener)

  return () => {
    state.listeners.delete(listener)
  }
}

function destroy(state: EngineState) {
  stopWarm(state)
  state.surfaces.forEach(releaseCanvases)
  state.surfaces.clear()
  state.holds = 0
  state.listeners.clear()
  unsubscribe(state)
  state.scheduler.halt()
  state.manager.teardown()
}

function stateOf(options: FinishEngineOptions) {
  const host = options.host
  const state: EngineState = {
    options,
    manager: createFinishContext((offscreen) => host.createCanvas(offscreen), {
      onStatus: (status) => broadcast(state, status)
    }),
    scheduler: createScheduler({
      host,
      dpr: () => host.dpr(),
      live: () => state.options.live,
      reduced: () => state.reduced,
      context: () => state.manager.acquire(),
      onFailed: (record) => fail(state, record)
    }),
    surfaces: new Set(),
    listeners: new Set(),
    holds: 0,
    reduced: false,
    motion: null,
    stopTheme: null,
    cancel_warm: null,
    wakeAll: () => state.surfaces.forEach((record) => wake(state, record))
  }

  return state
}

export function createFinishEngine(options: FinishEngineOptions): FinishEngine {
  const state = stateOf(options)

  return {
    available: () => available(state),
    status: () => state.manager.status(),
    onStatus: (listener) => onStatus(state, listener),
    createSurface: (input) => createSurface(state, input),
    hold: (finishes) => hold(state, finishes),
    destroy: () => destroy(state)
  }
}
