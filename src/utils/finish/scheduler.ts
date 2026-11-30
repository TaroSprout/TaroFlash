import type { FinishContext } from './context'
import type { PassFrame } from './programs'
import { isBusy, measure, rank, stepFrame, type SurfaceRecord, type SurfaceTarget } from './surface'

export type FrameHost = {
  requestFrame: (callback: (now: number) => void) => number
  cancelFrame: (id: number) => void
}

export type SchedulerDeps = {
  host: () => FrameHost
  live: () => number
  reduced: () => boolean
  context: () => FinishContext | null
  onFailed: (record: SurfaceRecord) => void
}

type SchedulerState = {
  deps: SchedulerDeps
  awake: Set<SurfaceRecord>
  frame_id: number
  last: number
}

const FIRST_DT = 1 / 60
const MAX_DT = 0.1

function scaledLength(length: number, scale: number) {
  const scaled = Math.round(length * scale)

  return Math.max(1, scaled)
}

function scaleFrame(frame: PassFrame, scale: number): PassFrame {
  if (scale === 1) return frame

  const width = scaledLength(frame.width, scale)
  const height = scaledLength(frame.height, scale)

  return { ...frame, width, height, dpr: frame.dpr * scale }
}

function fitTarget(canvas: HTMLCanvasElement, frame: PassFrame) {
  if (canvas.width !== frame.width) canvas.width = frame.width
  if (canvas.height !== frame.height) canvas.height = frame.height
}

function blit(context: FinishContext, target: SurfaceTarget, frame: PassFrame) {
  fitTarget(target.canvas, frame)

  if (target.kind === 'bitmap') {
    const bitmap = (context.canvas as OffscreenCanvas).transferToImageBitmap()
    return target.context.transferFromImageBitmap(bitmap)
  }

  target.context.clearRect(0, 0, frame.width, frame.height)
  target.context.drawImage(context.canvas, 0, 0)
}

function drawTarget(
  context: FinishContext,
  record: SurfaceRecord,
  target: SurfaceTarget,
  frame: PassFrame
) {
  const pass_frame = scaleFrame(frame, target.scale)
  const uniforms = record.uniforms

  if (!uniforms) return false
  if (!context.renderer.draw(record.finish, target.pass, pass_frame, uniforms)) return false

  blit(context, target, pass_frame)

  return true
}

function paint(
  state: SchedulerState,
  context: FinishContext,
  record: SurfaceRecord,
  now: number,
  dt: number
) {
  const reduced = state.deps.reduced()
  const frame = stepFrame(record, now, dt, reduced)

  if (!frame) return state.awake.delete(record)

  const drawn = record.targets.every((target) => drawTarget(context, record, target, frame))

  if (!drawn) return state.deps.onFailed(record)

  if (!isBusy(record, now, reduced)) state.awake.delete(record)
}

export function pickLive(awake: Iterable<SurfaceRecord>, live: number, now: number) {
  const ranked = [...awake].sort((a, b) => rank(a, now) - rank(b, now))

  const count = Math.max(0, live)

  return ranked.slice(0, count)
}

function stop(state: SchedulerState) {
  state.awake.clear()
  state.last = 0
}

function tick(state: SchedulerState, now: number) {
  const dt = state.last ? Math.min(MAX_DT, (now - state.last) / 1000) : FIRST_DT
  const context = state.deps.context()
  const live = state.deps.live()
  const picked = context ? pickLive(state.awake, live, now) : []
  const dpr = window.devicePixelRatio
  state.frame_id = 0
  state.last = now

  if (!context || picked.length === 0) return stop(state)

  picked.forEach((record) => measure(record, dpr))
  picked.forEach((record) => paint(state, context, record, now, dt))

  if (state.awake.size === 0) return stop(state)

  state.frame_id = state.deps.host().requestFrame((next) => tick(state, next))
}

export function createScheduler(deps: SchedulerDeps) {
  const state: SchedulerState = { deps, awake: new Set(), frame_id: 0, last: 0 }

  return {
    isAwake: (record: SurfaceRecord) => state.awake.has(record),
    wake(record: SurfaceRecord) {
      state.awake.add(record)

      if (state.frame_id !== 0) return

      state.frame_id = deps.host().requestFrame((now) => tick(state, now))
    },
    sleep: (record: SurfaceRecord) => state.awake.delete(record),
    halt() {
      if (state.frame_id !== 0) deps.host().cancelFrame(state.frame_id)

      state.frame_id = 0
      stop(state)
    }
  }
}

export type FinishScheduler = ReturnType<typeof createScheduler>
