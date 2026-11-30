import { throwInDev } from '@/utils/throw-in-dev'
import { FINISHES, type FinishName, type FinishPass, type UniformValues } from './finishes'
import { misfitUniforms } from './finishes/spec'
import type { ElementSize } from './host'
import type { PassFrame } from './programs'
import { sweepAt } from './timing'
import { readFinishTokens, type TokenColors } from './tokens'

export type SurfaceCanvases = {
  base: HTMLCanvasElement
  lights: readonly HTMLCanvasElement[]
}

export type SurfaceInput = {
  finish: FinishName
  root: Element
  canvases: SurfaceCanvases
  onFallback?: () => void
}

type TargetBase = { pass: FinishPass; scale: number; canvas: HTMLCanvasElement }

export type SurfaceTarget =
  | (TargetBase & { kind: 'bitmap'; context: ImageBitmapRenderingContext })
  | (TargetBase & { kind: 'copy'; context: CanvasRenderingContext2D })

export type SurfaceRecord = {
  finish: FinishName
  root: Element
  targets: SurfaceTarget[]
  values: UniformValues | null
  sweep_delay: number
  size: { width: number; height: number; dpr: number }
  pointer: { x: number; y: number; engaged: boolean }
  eased: { x: number; y: number; active: number }
  sweep: { on: boolean; started: number | null }
  onFallback?: () => void
}

const SETTLE_THRESHOLD = 0.002
const MAX_DPR = 2
const REST_LIGHT = { pointer: [0.5, 0.5] as const, active: 0 }

function targetOf(canvas: HTMLCanvasElement, pass: FinishPass, scale: number, bitmap: boolean) {
  if (bitmap) {
    const context = canvas.getContext('bitmaprenderer')
    return context ? { kind: 'bitmap' as const, pass, scale, canvas, context } : null
  }

  const context = canvas.getContext('2d')

  return context ? { kind: 'copy' as const, pass, scale, canvas, context } : null
}

function targetsOf(input: SurfaceInput, bitmap: boolean) {
  const lights = FINISHES[input.finish].lights
  const base = targetOf(input.canvases.base, 'base', 1, bitmap)
  const rest = lights.map((light, i) => {
    const canvas = input.canvases.lights[i]
    return canvas ? targetOf(canvas, light.pass, light.scale, bitmap) : null
  })
  const targets = [base, ...rest]

  if (targets.some((target) => target === null)) return null

  return targets as SurfaceTarget[]
}

function valuesOf(finish: FinishName, colours: TokenColors) {
  const spec = FINISHES[finish]
  const values = spec.values(colours)
  const misfit = misfitUniforms(spec, values)

  if (misfit.length > 0) throwInDev(`finish ${finish} uniforms misfit their schema: ${misfit}`)

  return values
}

export function refreshTokens(record: SurfaceRecord) {
  const spec = FINISHES[record.finish]
  const tokens = readFinishTokens(record.root, spec.tokens)

  record.values = tokens ? valuesOf(record.finish, tokens.colours) : null
  record.sweep_delay = tokens?.sweep_delay ?? 0

  return record.values !== null
}

export function createRecord(input: SurfaceInput, bitmap: boolean): SurfaceRecord | null {
  const targets = targetsOf(input, bitmap)

  if (!targets) return null

  const record: SurfaceRecord = {
    finish: input.finish,
    root: input.root,
    targets,
    values: null,
    sweep_delay: 0,
    size: { width: 0, height: 0, dpr: 1 },
    pointer: { x: 0.5, y: 0.5, engaged: false },
    eased: { x: 0.5, y: 0.5, active: 0 },
    sweep: { on: false, started: null },
    onFallback: input.onFallback
  }

  return refreshTokens(record) ? record : null
}

export function resize(record: SurfaceRecord, css: ElementSize, device_pixel_ratio: number) {
  const dpr = Math.min(device_pixel_ratio || 1, MAX_DPR)

  record.size.width = Math.round(css.width * dpr)
  record.size.height = Math.round(css.height * dpr)
  record.size.dpr = dpr
}

function easeLight(record: SurfaceRecord, dt: number) {
  const { pointer, eased } = record
  const follow = 1 - Math.exp(-dt * 10)
  const settle = 1 - Math.exp(-dt * (pointer.engaged ? 8 : 3))

  eased.x += (pointer.x - eased.x) * follow
  eased.y += (pointer.y - eased.y) * follow
  eased.active += ((pointer.engaged ? 1 : 0) - eased.active) * settle
}

function sweepElapsed(record: SurfaceRecord, now: number) {
  if (!record.sweep.on) return null

  record.sweep.started ??= now

  return (now - record.sweep.started) / 1000
}

export function stepFrame(record: SurfaceRecord, now: number, dt: number, reduced: boolean) {
  const { width, height, dpr } = record.size

  const timing = FINISHES[record.finish].sweep

  if (width === 0 || height === 0 || !record.values) return null
  if (reduced) return { width, height, dpr, ...REST_LIGHT, sweep: timing.rest } satisfies PassFrame

  easeLight(record, dt)
  const elapsed = sweepElapsed(record, now)
  const sweep = sweepAt(elapsed, record.sweep_delay, timing)
  const { x, y, active } = record.eased

  const pointer = [x, y] as const

  return { width, height, dpr, pointer, active, sweep } satisfies PassFrame
}

export function isSweeping(record: SurfaceRecord, now: number) {
  const { on, started } = record.sweep

  if (!on) return false
  if (started === null) return true

  const { duration } = FINISHES[record.finish].sweep

  return (now - started) / 1000 < record.sweep_delay + duration
}

function settle(record: SurfaceRecord) {
  const { pointer, eased } = record
  const target = pointer.engaged ? 1 : 0
  const drift = Math.abs(pointer.x - eased.x) + Math.abs(pointer.y - eased.y)

  if (drift + Math.abs(target - eased.active) > SETTLE_THRESHOLD) return false

  eased.x = pointer.x
  eased.y = pointer.y
  eased.active = target

  return true
}

export function isBusy(record: SurfaceRecord, now: number, reduced: boolean) {
  if (reduced) return false
  if (isSweeping(record, now)) return true

  return !settle(record)
}

export function rank(record: SurfaceRecord, now: number) {
  if (record.pointer.engaged) return 0
  if (isSweeping(record, now)) return 1

  return 2
}

export function releaseCanvases(record: SurfaceRecord) {
  for (const target of record.targets) {
    target.canvas.width = 0
    target.canvas.height = 0
  }
}
