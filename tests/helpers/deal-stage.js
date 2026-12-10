import { vi } from 'vite-plus/test'
import { gsap } from 'gsap'

export function pathLayer({ centred = 2, count = 4 } = {}) {
  const layer = document.createElement('div')
  const stops = Array.from({ length: count }, (_, index) => {
    const stop = document.createElement('button')
    stop.setAttribute('data-deal-stop', '')
    if (index === centred) stop.setAttribute('data-centred', 'true')
    layer.append(stop)
    return stop
  })
  const line = document.createElement('div')
  line.setAttribute('data-deal-line', '')
  layer.append(line)
  document.body.append(layer)

  return { layer, stops, line }
}

export function marked(el, attribute, count = 3) {
  return Array.from({ length: count }, () => {
    const child = document.createElement('div')
    child.setAttribute(attribute, '')
    el.append(child)
    return child
  })
}

export function hand(count = 3, attribute = 'data-deal-tile') {
  const el = document.createElement('div')
  const tiles = marked(el, attribute, count)
  document.body.append(el)

  return { el, tiles }
}

export function tweenOf(el) {
  return gsap.getTweensOf(el)[0]
}

export function tilesTweenOf(timeline) {
  return timeline.getChildren(false, true, false)[0]
}

export function ticker() {
  const tick = vi.fn()
  const ticks = () => tick.mock.calls.length

  return { tick, ticks }
}
