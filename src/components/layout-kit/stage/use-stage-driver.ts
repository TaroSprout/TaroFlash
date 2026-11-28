import { gsap } from 'gsap'
import { onBeforeUnmount, type Ref } from 'vue'
import { DURATIONS } from '@/utils/motion/vocabulary'
import type { Drive, DriveOptions, DrivenChange } from '@/utils/motion/types'
import { reserveHeightTween } from './height-budget'

const DEFAULT_DURATION = DURATIONS[200].s

const NOOP = () => {}

type Axis = 'height' | 'width'

export type { Drive, DriveOptions, DrivenChange }

type DriverState = {
  box: Ref<HTMLElement | null>
  generation: number
  tween: gsap.core.Tween | null
}

function stopCurrent(state: DriverState) {
  state.tween?.kill()
  state.tween = null

  state.generation++
}

function sizeOf(el: HTMLElement, axis: Axis) {
  return axis === 'height' ? el.offsetHeight : el.offsetWidth
}

function handBack(el: HTMLElement, axis: Axis, options: DriveOptions) {
  if (options.handBack) el.style.removeProperty(axis)
}

function finish(el: HTMLElement, axis: Axis, options: DriveOptions, settle: () => void) {
  handBack(el, axis, options)

  options.onSettled?.()
  settle()
}

function tweenAxis(
  state: DriverState,
  el: HTMLElement,
  axis: Axis,
  [from, target]: [number, number],
  options: DriveOptions
) {
  const release = reserveHeightTween()

  if (!release) return null

  return new Promise<void>((settle) => {
    el.style.overflow = 'hidden'

    state.tween = gsap.fromTo(
      el,
      { [axis]: from },
      {
        [axis]: target,
        duration: options.duration ?? DEFAULT_DURATION,
        ease: options.ease ?? 'out',
        onComplete() {
          release()
          state.tween = null
          el.style.removeProperty('overflow')
          finish(el, axis, options, settle)
        },
        onInterrupt() {
          release()
          settle()
        }
      }
    )
  })
}

function settledChange(): DrivenChange {
  return { settled: Promise.resolve(), cancel: NOOP }
}

function cancelGeneration(state: DriverState) {
  const gen = state.generation

  return () => {
    if (gen !== state.generation) return

    stopCurrent(state)
  }
}

function startDrive(
  state: DriverState,
  el: HTMLElement,
  axis: Axis,
  target: number,
  options: DriveOptions
): DrivenChange {
  if (options.from !== undefined) el.style[axis] = `${options.from}px`

  const from = options.from ?? sizeOf(el, axis)

  if (from === target) {
    handBack(el, axis, options)
    return settledChange()
  }

  const settled = tweenAxis(state, el, axis, [from, target], options)

  if (settled) return { settled, cancel: cancelGeneration(state) }

  el.style[axis] = `${target}px`
  finish(el, axis, options, NOOP)

  return settledChange()
}

function drive(state: DriverState, axis: Axis, target: number, options: DriveOptions = {}) {
  const el = state.box.value

  if (!el) return settledChange()

  stopCurrent(state)

  return startDrive(state, el, axis, target, options)
}

export function useStageDriver(box: Ref<HTMLElement | null>) {
  const state: DriverState = { box, generation: 0, tween: null }

  onBeforeUnmount(cancel)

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

  return { driveHeight, driveWidth, claim, cancel }
}
