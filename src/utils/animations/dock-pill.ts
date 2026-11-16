import { motion } from '@/utils/motion/driver'
import { pinOutOfFlow } from './pin-out-of-flow'
import type { Drive, MotionContext, MotionOptions } from '@/utils/motion/types'

const FADE_DURATION = 150

function pillParts(el: Element) {
  const keys = el.parentElement as HTMLElement
  const pill = keys.parentElement as HTMLElement

  return { keys, pill }
}

function flowChildren(keys: HTMLElement) {
  return Array.from(keys.children).filter(
    (child) => (child as HTMLElement).style.position !== 'absolute'
  )
}

function pillEnterSpan(el: Element) {
  const { keys, pill } = pillParts(el)
  const siblings = flowChildren(keys).filter((child) => child !== el)
  const row_gap = getComputedStyle(keys).rowGap
  const gap = parseFloat(row_gap) || 0

  const to = keys.offsetHeight
  const resting = siblings.length ? to - (el as HTMLElement).offsetHeight - gap : 0
  const from = pill.style.height ? pill.offsetHeight : resting

  return { from, to }
}

function runPillMotion(
  el: Element,
  driveHeight: Drive,
  build: (node: HTMLElement, ctx: MotionContext, drive: Drive) => void,
  motionOptions: MotionOptions,
  done: () => void
) {
  let pillSettled: Promise<void> = Promise.resolve()

  const handle = motion((node, ctx) => {
    build(node, ctx, (target, options) => {
      const change = driveHeight(target, options)
      pillSettled = change.settled

      return change
    })
  }, motionOptions)(el as HTMLElement)

  void Promise.all([handle.done, pillSettled]).then(done)
}

const widthHolder = new WeakMap<HTMLElement, object>()

function holdWidth(pill: HTMLElement) {
  const token = {}
  widthHolder.set(pill, token)
  pill.style.width = `${pill.offsetWidth}px`

  return token
}

function releaseWidth(pill: HTMLElement, token: object, done: () => void) {
  if (widthHolder.get(pill) === token) pill.style.width = ''

  done()
}

export function dockPillKeyEnter(driveHeight: Drive) {
  return (el: Element, done: () => void) => {
    const { from, to } = pillEnterSpan(el)

    runPillMotion(
      el,
      driveHeight,
      (node, ctx, drive) => {
        const duration = ctx.duration(FADE_DURATION)
        const ease = ctx.ease('out')

        drive(to, { duration, ease, from, handBack: true })

        ctx.tl.fromTo(node, { opacity: 0 }, { opacity: 1, duration, ease }, 0)
      },
      { clearOnComplete: true },
      done
    )
  }
}

export function dockPillKeyLeave(driveHeight: Drive) {
  return (el: Element, done: () => void) => {
    const { keys, pill } = pillParts(el)

    const from = pill.offsetHeight
    const width_token = holdWidth(pill)

    runPillMotion(
      el,
      driveHeight,
      (node, ctx, drive) => {
        node.inert = true
        pinOutOfFlow(node, { freeze: true })

        const to = flowChildren(keys).length ? keys.offsetHeight : 0

        const duration = ctx.duration(FADE_DURATION)
        const ease = ctx.ease('in')

        drive(to, { duration, ease, from, handBack: true })

        ctx.tl.to(node, { opacity: 0, duration, ease })
      },
      { interrupt: 'snap-complete' },
      () => releaseWidth(pill, width_token, done)
    )
  }
}
