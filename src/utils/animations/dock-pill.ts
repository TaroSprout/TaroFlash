import { gsap } from 'gsap'
import { settled } from '@/utils/motion/interrupt'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { pinOutOfFlow } from './pin-out-of-flow'
import type { Drive } from '@/utils/motion/types'

const FADE_DURATION = DURATIONS[150].s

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
    const fade = { duration: FADE_DURATION, ease: 'out' }

    const pill = driveHeight(to, { ...fade, from, handBack: true })
    const key = gsap.fromTo(
      el,
      { opacity: 0 },
      { opacity: 1, ...fade, clearProps: 'transform,opacity' }
    )

    const faded = settled(key)

    void Promise.all([faded, pill.settled]).then(done)
  }
}

export function dockPillKeyLeave(driveHeight: Drive) {
  return (el: Element, done: () => void) => {
    const { keys, pill } = pillParts(el)
    const node = el as HTMLElement

    const from = pill.offsetHeight
    const width_token = holdWidth(pill)

    node.inert = true
    pinOutOfFlow(node, { freeze: true })

    const to = flowChildren(keys).length ? keys.offsetHeight : 0
    const fade = { duration: FADE_DURATION, ease: 'in' }

    const height = driveHeight(to, { ...fade, from, handBack: true })
    const key = gsap.to(node, { opacity: 0, ...fade })

    const faded = settled(key)

    void Promise.all([faded, height.settled]).then(() => releaseWidth(pill, width_token, done))
  }
}
