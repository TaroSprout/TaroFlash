import { onBeforeUnmount, type Ref } from 'vue'
import { motion } from '@/utils/motion/driver'
import type {
  Drive,
  DriveOptions,
  DrivenChange,
  MotionContext,
  MotionHandle
} from '@/utils/motion/types'
import { reserveHeightTween } from './height-budget'

const DEFAULT_DURATION = 200

const NOOP = () => {}

type Axis = 'height' | 'width'

export type { Drive, DriveOptions, DrivenChange }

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

function releaseReservation(state: DriverState) {
  state.release()
  state.release = NOOP
}

function stopCurrent(state: DriverState) {
  releaseReservation(state)

  state.handle?.cancel()
  state.handle = null

  settleDriven(state)

  state.generation++
}

function sizeOf(el: HTMLElement, axis: Axis) {
  return axis === 'height' ? el.offsetHeight : el.offsetWidth
}

function handBack(el: HTMLElement, axis: Axis, options: DriveOptions) {
  if (options.handBack) el.style.removeProperty(axis)
}

function finish(state: DriverState, el: HTMLElement, axis: Axis, options: DriveOptions) {
  handBack(el, axis, options)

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
    if (gen !== state.generation) return

    releaseReservation(state)

    state.handle = null
    el.style.removeProperty('overflow')
    finish(state, el, axis, options)
  })
}

function drivenChange(settled: Promise<void>, cancel: () => void) {
  return { settled, cancel }
}

function cancelGeneration(state: DriverState) {
  const gen = state.generation

  return () => {
    if (gen !== state.generation) return

    stopCurrent(state)
  }
}

function snapTo(
  state: DriverState,
  el: HTMLElement,
  axis: Axis,
  target: number,
  options: DriveOptions
) {
  el.style[axis] = `${target}px`
  finish(state, el, axis, options)
}

function beginDrive(state: DriverState, el: HTMLElement, axis: Axis, options: DriveOptions) {
  const settled = new Promise<void>((resolve) => {
    state.settle = resolve
  })

  if (options.from !== undefined) el.style[axis] = `${options.from}px`

  const from = options.from ?? sizeOf(el, axis)

  return { settled, from }
}

function settleUnchanged(state: DriverState, el: HTMLElement, axis: Axis, options: DriveOptions) {
  handBack(el, axis, options)
  settleDriven(state)
}

function startDrive(
  state: DriverState,
  el: HTMLElement,
  axis: Axis,
  target: number,
  options: DriveOptions
) {
  const { settled, from } = beginDrive(state, el, axis, options)

  if (from === target) {
    settleUnchanged(state, el, axis, options)
    return drivenChange(settled, NOOP)
  }

  const reserved = reserveHeightTween()

  if (!reserved) {
    snapTo(state, el, axis, target, options)
    return drivenChange(settled, NOOP)
  }

  state.release = reserved
  const cancel = cancelGeneration(state)

  runAxisTween(state, el, axis, [from, target], options)

  return drivenChange(settled, cancel)
}

function drive(state: DriverState, axis: Axis, target: number, options: DriveOptions = {}) {
  const el = state.box.value

  if (!el) {
    const settled = Promise.resolve()

    return drivenChange(settled, NOOP)
  }

  stopCurrent(state)

  return startDrive(state, el, axis, target, options)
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
