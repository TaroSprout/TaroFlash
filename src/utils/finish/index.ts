import type { EngineStatus } from './context'
import { createFinishEngine, type FinishEngine, type FinishEngineOptions } from './engine'
import type { FinishName } from './finishes'
import { browserHost, type FinishHost, type MotionSource } from './host'
import type { SurfaceInput } from './surface'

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
export { createFinishEngine } from './engine'
export type { FinishEngine, FinishEngineOptions, FinishSurface } from './engine'
export { browserHost } from './host'
export type { FinishHost, FrameHost, MotionSource } from './host'

type DefaultConfig = { live: number; resident: number; reduced_motion: boolean }

const motion_listeners = new Set<(reduced: boolean) => void>()
let reduced_motion = false
let default_engine: { engine: FinishEngine; options: FinishEngineOptions } | null = null

function pushedMotion(onChange: (reduced: boolean) => void): MotionSource {
  motion_listeners.add(onChange)

  return {
    matches: () => reduced_motion,
    stop: () => motion_listeners.delete(onChange)
  }
}

function defaultEngine() {
  if (default_engine) return default_engine

  const host: FinishHost = { ...browserHost(), reducedMotion: pushedMotion }
  const options: FinishEngineOptions = { host, live: 4, resident: 24 }
  default_engine = { engine: createFinishEngine(options), options }

  return default_engine
}

function setReducedMotion(next: boolean) {
  if (reduced_motion === next) return

  reduced_motion = next
  motion_listeners.forEach((listener) => listener(next))
}

export function configureFinishEngine(next: Partial<DefaultConfig>) {
  const { options } = defaultEngine()

  if (next.live !== undefined) options.live = next.live
  if (next.resident !== undefined) options.resident = next.resident
  if (next.reduced_motion !== undefined) setReducedMotion(next.reduced_motion)
}

export function finishEngineAvailable() {
  return defaultEngine().engine.available()
}

export function finishEngineStatus() {
  return defaultEngine().engine.status()
}

export function onEngineStatus(listener: (status: EngineStatus) => void) {
  return defaultEngine().engine.onStatus(listener)
}

export function createSurface(input: SurfaceInput) {
  return defaultEngine().engine.createSurface(input)
}

export function holdFinishEngine(finishes: readonly FinishName[]) {
  return defaultEngine().engine.hold(finishes)
}
