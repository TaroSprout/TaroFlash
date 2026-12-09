import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { defineComponent, h, useTemplateRef } from 'vue'
import { mount } from '@vue/test-utils'
import { tileInSight, useHandSight } from '@/views/study-session/composables/hand-sight'

let observers

beforeEach(() => {
  observers = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback, options) {
        this.callback = callback
        this.options = options
        this.observe = vi.fn()
        this.disconnect = vi.fn()
        observers.push(this)
      }
    }
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const Hand = defineComponent({
  setup() {
    const scroller = useTemplateRef('scroller')
    useHandSight(scroller)

    return () =>
      h('div', { ref: 'scroller' }, [
        h('div', { 'data-deal-tile': '' }),
        h('div', { 'data-deal-tile': '' })
      ])
  }
})

function tilesOf(wrapper) {
  return Array.from(wrapper.element.querySelectorAll('[data-deal-tile]'))
}

function boxed(el, top) {
  el.getBoundingClientRect = () => ({ top, left: 0, bottom: top + 100, right: 100 })

  return el
}

describe('useHandSight', () => {
  test('watches every tile from inside the hand', () => {
    const wrapper = mount(Hand)

    expect(observers[0].options.root).toBe(wrapper.element)
    expect(observers[0].observe).toHaveBeenCalledTimes(2)
  })

  test('marks each tile with whether it is in sight', () => {
    const wrapper = mount(Hand)
    const [top, bottom] = tilesOf(wrapper)

    observers[0].callback([
      { target: top, isIntersecting: true },
      { target: bottom, isIntersecting: false }
    ])

    expect(top.getAttribute('data-deal-seen')).toBe('true')
    expect(bottom.getAttribute('data-deal-seen')).toBe('false')
  })

  test('stops watching once the hand unmounts', () => {
    const wrapper = mount(Hand)

    wrapper.unmount()

    expect(observers[0].disconnect).toHaveBeenCalled()
  })
})

describe('tileInSight', () => {
  const scroller = boxed(document.createElement('div'), 0)

  test('trusts the mark once the tile has one', () => {
    const tile = boxed(document.createElement('div'), 0)
    tile.setAttribute('data-deal-seen', 'false')

    expect(tileInSight(scroller, tile)).toBe(false)
  })

  test('measures a tile not yet marked', () => {
    const near = boxed(document.createElement('div'), 50)
    const far = boxed(document.createElement('div'), 500)

    expect(tileInSight(scroller, near)).toBe(true)
    expect(tileInSight(scroller, far)).toBe(false)
  })

  test("measures against the tile's own scroller, not the narrower root it is handed", () => {
    const root = document.createElement('div')
    root.getBoundingClientRect = () => ({ top: 0, left: 0, bottom: 100, right: 100 })
    const lane = document.createElement('div')
    lane.setAttribute('data-hand-scroller', '')
    lane.getBoundingClientRect = () => ({ top: 0, left: 0, bottom: 100, right: 200 })
    const tile = document.createElement('div')
    tile.getBoundingClientRect = () => ({ top: 0, left: 150, bottom: 100, right: 250 })
    lane.append(tile)
    root.append(lane)

    expect(tileInSight(root, tile)).toBe(true)
  })
})
