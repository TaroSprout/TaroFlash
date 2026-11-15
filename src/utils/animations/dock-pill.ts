import { dockKeyFadeIn, dockKeyFadeOut } from './dock-keys'

const PILL_DURATION = 0.15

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

function tweenPill(pill: HTMLElement, from: number, to: number, onComplete: () => void) {
  pill.getAnimations().forEach((animation) => animation.cancel())

  const animation = pill.animate([{ height: `${from}px` }, { height: `${to}px` }], {
    duration: PILL_DURATION * 1000,
    easing: 'ease-in-out'
  })

  animation.onfinish = onComplete
  animation.oncancel = onComplete
}

function joinDone(done: () => void) {
  let pending = 2

  return () => {
    pending -= 1
    if (pending === 0) done()
  }
}

export function dockPillKeyEnter(el: Element, done: () => void) {
  const { keys, pill } = pillParts(el)
  const finish = joinDone(done)
  const siblings = flowChildren(keys).filter((child) => child !== el)
  const gap = parseFloat(getComputedStyle(keys).rowGap) || 0

  const to = keys.offsetHeight
  const from = siblings.length ? to - (el as HTMLElement).offsetHeight - gap : 0

  tweenPill(pill, from, to, finish)
  dockKeyFadeIn(el, finish)
}

export function dockPillKeyLeave(el: Element, done: () => void) {
  const { keys, pill } = pillParts(el)
  const finish = joinDone(done)
  const from = keys.offsetHeight

  dockKeyFadeOut(el, finish)

  const to = flowChildren(keys).length ? keys.offsetHeight : 0

  tweenPill(pill, from, to, finish)
}
