import { createFinishContext, type EngineStatus } from './context'
import type { FinishName } from './finishes'
import type { ElementSize, FinishHost, MotionSource } from './host'
import { createScheduler } from './scheduler'
import {
  cancelSweep,
  createRecord,
  refreshTokens,
  releaseCanvases,
  resize,
  startSweep,
  type SurfaceInput,
  type SurfaceRecord
} from './surface'
import { clamp01, SWEEP_ANIMATION } from './timing'
import { createWarmQueue, type WarmQueue } from './warmup'

export type FinishEngineOptions = { host: FinishHost; live: number; resident: number }

export type FinishSurface = {
  point: (x: number, y: number) => void
  release: () => void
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
  holds: Set<symbol>
  detach: Map<SurfaceRecord, () => void>
  reduced: boolean
  motion: MotionSource | null
  stopTheme: (() => void) | null
  warm: WarmQueue
  wakeAll: () => void
}

function recover(state: EngineState) {
  state.warm.resume()
  state.surfaces.forEach((record) => wake(state, record))
}

function broadcast(state: EngineState, status: EngineStatus) {
  state.listeners.forEach((listener) => listener(status))

  if (status === 'ready') recover(state)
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
}

function unsubscribe(state: EngineState) {
  state.stopTheme?.()
  state.stopTheme = null
  state.motion?.stop()
  state.motion = null
}

function settle(state: EngineState) {
  if (state.surfaces.size + state.holds.size > 0) return

  unsubscribe(state)
  state.scheduler.halt()
  state.manager.idle()
}

function remove(state: EngineState, record: SurfaceRecord) {
  if (!state.surfaces.delete(record)) return false

  state.detach.get(record)?.()
  state.detach.delete(record)
  state.scheduler.sleep(record)
  settle(state)

  return true
}

function fail(state: EngineState, record: SurfaceRecord) {
  if (remove(state, record)) record.onFallback?.()
}

function handleOf(state: EngineState, record: SurfaceRecord): FinishSurface {
  const live = () => state.surfaces.has(record) && !state.reduced

  return {
    point(x, y) {
      record.pointer = { x: clamp01(x), y: clamp01(y), engaged: true }
      if (live()) wake(state, record)
    },
    release() {
      record.pointer = { x: 0.5, y: 0.5, engaged: false }
      if (live()) wake(state, record)
    },
    dispose() {
      remove(state, record)
      releaseCanvases(record)
    }
  }
}

function available(state: EngineState) {
  return state.options.resident > 0 && state.manager.available()
}

function onResize(state: EngineState, record: SurfaceRecord, size: ElementSize) {
  if (!state.surfaces.has(record)) return

  const dpr = state.options.host.dpr()
  resize(record, size, dpr)
  wake(state, record)
}

function onSweepStart(state: EngineState, record: SurfaceRecord, event: AnimationEvent) {
  if (event.animationName !== SWEEP_ANIMATION) return

  startSweep(record, event.timeStamp)
  wake(state, record)
}

function onSweepCancel(state: EngineState, record: SurfaceRecord, event: AnimationEvent) {
  if (event.animationName !== SWEEP_ANIMATION) return

  cancelSweep(record)
  wake(state, record)
}

function listen(state: EngineState, record: SurfaceRecord, base: HTMLCanvasElement) {
  const root = record.root
  const start = (event: AnimationEvent) => onSweepStart(state, record, event)
  const cancel = (event: AnimationEvent) => onSweepCancel(state, record, event)
  const unobserve = state.options.host.observeSize(base, (next) => onResize(state, record, next))

  root.addEventListener('animationstart', start)
  root.addEventListener('animationcancel', cancel)

  return () => {
    unobserve()
    root.removeEventListener('animationstart', start)
    root.removeEventListener('animationcancel', cancel)
  }
}

function createSurface(state: EngineState, input: SurfaceInput): FinishSurface | null {
  if (state.surfaces.size >= state.options.resident || !available(state)) return null

  const context = state.manager.acquire()
  const record = context ? createRecord(input, context.transfer) : null

  if (!record) return null

  const host = state.options.host
  const base = input.canvases.base
  const size = host.measureSize(base)
  const dpr = host.dpr()
  resize(record, size, dpr)

  subscribe(state)
  state.surfaces.add(record)
  const detach = listen(state, record, base)
  state.detach.set(record, detach)
  state.scheduler.wake(record)

  return handleOf(state, record)
}

function releaseHold(state: EngineState, token: symbol, finishes: readonly FinishName[]) {
  if (!state.holds.delete(token)) return

  state.warm.remove(finishes)

  settle(state)
}

function hold(state: EngineState, finishes: readonly FinishName[]) {
  if (!available(state)) return () => {}

  const token = Symbol('hold')
  const held = [...finishes]

  subscribe(state)
  state.holds.add(token)
  state.warm.add(held)

  return () => releaseHold(state, token, held)
}

function onStatus(state: EngineState, listener: (status: EngineStatus) => void) {
  state.listeners.add(listener)

  return () => {
    state.listeners.delete(listener)
  }
}

function destroy(state: EngineState) {
  state.warm.stop()
  state.surfaces.forEach(releaseCanvases)
  state.surfaces.clear()
  state.detach.forEach((stop) => stop())
  state.detach.clear()
  state.holds.clear()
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
      live: () => state.options.live,
      reduced: () => state.reduced,
      context: () => state.manager.acquire(),
      onFailed: (record) => fail(state, record)
    }),
    surfaces: new Set(),
    listeners: new Set(),
    holds: new Set(),
    detach: new Map(),
    reduced: false,
    motion: null,
    stopTheme: null,
    warm: createWarmQueue({
      host,
      renderer: () => state.manager.acquire()?.renderer ?? null
    }),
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
