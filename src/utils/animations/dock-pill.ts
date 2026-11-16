import { motion } from '@/utils/motion/driver'
import { pinOutOfFlow } from './pin-out-of-flow'

const FADE_DURATION = 150

type DriveHeightOptions = { duration: number; ease: string }
type DriveHeight = (target: number, options: DriveHeightOptions) => { settled: Promise<void> }

const latestDrive = new WeakMap<HTMLElement, number>()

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

function drivePill(
  driveHeight: DriveHeight,
  pill: HTMLElement,
  target: number,
  options: DriveHeightOptions
) {
  const id = (latestDrive.get(pill) ?? 0) + 1
  latestDrive.set(pill, id)

  const { settled } = driveHeight(target, options)

  return settled.then(() => {
    if (latestDrive.get(pill) !== id) return

    pill.style.height = ''
    pill.style.width = ''
  })
}

export function dockPillKeyEnter(driveHeight: DriveHeight) {
  return (el: Element, done: () => void) => {
    const { keys, pill } = pillParts(el)
    const siblings = flowChildren(keys).filter((child) => child !== el)
    const gap = parseFloat(getComputedStyle(keys).rowGap) || 0

    const to = keys.offsetHeight
    const resting = siblings.length ? to - (el as HTMLElement).offsetHeight - gap : 0
    const from = pill.style.height ? pill.offsetHeight : resting

    pill.style.height = `${from}px`

    let pillSettled: Promise<void> = Promise.resolve()

    const handle = motion(
      (node, ctx) => {
        const duration = ctx.duration(FADE_DURATION)
        const ease = ctx.ease('out')

        pillSettled = drivePill(driveHeight, pill, to, { duration, ease })

        ctx.tl.fromTo(node, { opacity: 0 }, { opacity: 1, duration, ease }, 0)
      },
      { clearOnComplete: true }
    )(el as HTMLElement)

    void Promise.all([handle.done, pillSettled]).then(done)
  }
}

export function dockPillKeyLeave(driveHeight: DriveHeight) {
  return (el: Element, done: () => void) => {
    const { keys, pill } = pillParts(el)

    pill.style.height = `${pill.offsetHeight}px`
    pill.style.width = `${pill.offsetWidth}px`

    let pillSettled: Promise<void> = Promise.resolve()

    const handle = motion(
      (node, ctx) => {
        node.inert = true
        pinOutOfFlow(node, { freeze: true })

        const to = flowChildren(keys).length ? keys.offsetHeight : 0

        const duration = ctx.duration(FADE_DURATION)
        const ease = ctx.ease('in')

        pillSettled = drivePill(driveHeight, pill, to, { duration, ease })

        ctx.tl.to(node, { opacity: 0, duration, ease })
      },
      { interrupt: 'snap-complete' }
    )(el as HTMLElement)

    void Promise.all([handle.done, pillSettled]).then(done)
  }
}
