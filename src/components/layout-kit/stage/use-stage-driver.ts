import { onBeforeUnmount, type Ref } from 'vue'
import { motion } from '@/utils/motion/driver'
import type { MotionContext, MotionHandle } from '@/utils/motion/types'
import { reserveHeightTween } from './height-budget'

const DEFAULT_DURATION = 200

const NOOP = () => {}

type Axis = 'height' | 'width'

export type DriveOptions = {
  duration?: number
  ease?: string
  from?: number
  handBack?: boolean
  onSettled?: () => void
}

export type DrivenChange = {
  settled: Promise<void>
  cancel: () => void
}

export type Drive = (target: number, options?: DriveOptions) => DrivenChange

type DriverState = {
  box: Ref<HTMLElement | null>
  generation: number
  handle: MotionHandle | null
  release: () => void
  settle: (() => void) | null
}

function settleDriven(state: DriverState) {
  state.settle?.()
  state.settle = null
}

function stopCurrent(state: DriverState) {
  state.release()
  state.release = NOOP

  state.handle?.cancel()
  state.handle = null

  settleDriven(state)

  state.generation++
}

function sizeOf(el: HTMLElement, axis: Axis) {
  return axis === 'height' ? el.offsetHeight : el.offsetWidth
}

function finish(state: DriverState, el: HTMLElement, axis: Axis, options: DriveOptions) {
  if (options.handBack) el.style.removeProperty(axis)

  options.onSettled?.()
  settleDriven(state)
}

function runAxisTween(
  state: DriverState,
  el: HTMLElement,
  axis: Axis,
  [from, target]: [number, number],
  options: DriveOptions
) {
  const gen = state.generation

  el.style.overflow = 'hidden'
  state.handle = motion(
    (node, ctx: MotionContext) => {
      const duration = options.duration ?? ctx.duration(DEFAULT_DURATION)
      const ease = options.ease ?? ctx.ease('out')

      ctx.tl.fromTo(node, { [axis]: from }, { [axis]: target, duration, ease })
    },
    { promote: false }
  )(el)

  void state.handle.done.then(() => {
    state.release()

    if (gen !== state.generation) return

    state.handle = null
    el.style.removeProperty('overflow')
    finish(state, el, axis, options)
  })
}

function drive(state: DriverState, axis: Axis, target: number, options: DriveOptions = {}) {
  const el = state.box.value

  if (!el) return { settled: Promise.resolve(), cancel: NOOP }

  stopCurrent(state)

  const settled = new Promise<void>((resolve) => {
    state.settle = resolve
  })

  if (options.from !== undefined) el.style[axis] = `${options.from}px`
  const from = options.from ?? sizeOf(el, axis)

  if (from === target) {
    if (options.handBack) el.style.removeProperty(axis)
    settleDriven(state)
    return { settled, cancel: NOOP }
  }

  const reserved = reserveHeightTween()

  if (!reserved) {
    el.style[axis] = `${target}px`
    finish(state, el, axis, options)
    return { settled, cancel: NOOP }
  }

  state.release = reserved
  const gen = state.generation

  runAxisTween(state, el, axis, [from, target], options)

  return {
    settled,
    cancel: () => {
      if (gen !== state.generation) return

      stopCurrent(state)
    }
  }
}

export function useStageDriver(box: Ref<HTMLElement | null>) {
  const state: DriverState = { box, generation: 0, handle: null, release: NOOP, settle: null }

  const driveHeight: Drive = (target, options) => drive(state, 'height', target, options)
  const driveWidth: Drive = (target, options) => drive(state, 'width', target, options)

  function cancel() {
    stopCurrent(state)
  }

  function claim() {
    stopCurrent(state)
    const gen = state.generation

    return () => gen === state.generation
  }

  onBeforeUnmount(cancel)

  return { driveHeight, driveWidth, claim, cancel }
}
