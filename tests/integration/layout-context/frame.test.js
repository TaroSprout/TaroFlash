import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createLayoutContext } from '@/layout-context/context'
import Frame from '@/layout-context/frame.vue'

let wrapper
let report

function startContext() {
  createLayoutContext({
    start: (on_measure) => {
      report = on_measure
    },
    stop: () => {}
  })
}

function measurementOf(width) {
  return { width, insets: { top: 0, right: 0, bottom: 0, left: 0 } }
}

function mountFrame() {
  startContext()
  wrapper = mount(Frame, { attachTo: document.body })
  return wrapper.get('[data-testid="layout-frame"]').element
}

async function mountFrameAt(width) {
  const frame = mountFrame()
  report(measurementOf(width))
  await nextTick()
  return frame
}

function probe(frame, property) {
  const el = document.createElement('div')
  el.style.cssText = `position: absolute; ${property}`
  frame.appendChild(el)
  const style = getComputedStyle(el)
  const read = {
    height: parseFloat(style.height),
    width: parseFloat(style.width),
    paddingTop: parseFloat(style.paddingTop),
    paddingLeft: parseFloat(style.paddingLeft),
    paddingRight: parseFloat(style.paddingRight),
    maxWidth: style.maxWidth
  }
  el.remove()
  return read
}

function regions(frame) {
  return {
    header: probe(frame, 'height: var(--header-height)').height,
    dock_lane: probe(frame, 'width: var(--dock-lane-width)').width,
    dock_clearance: probe(frame, 'padding-top: var(--dock-clearance)').paddingTop,
    padding: probe(frame, 'padding-top: var(--content-padding)').paddingTop,
    start: probe(frame, 'padding-left: var(--content-start)').paddingLeft,
    end: probe(frame, 'padding-right: var(--content-end)').paddingRight,
    max: probe(frame, 'max-width: var(--content-max)').maxWidth
  }
}

beforeEach(async () => {
  await import('@/styles/main.css')
})

afterEach(() => {
  wrapper?.unmount()
})

describe('LayoutFrame', () => {
  test('has no flags before the first report', () => {
    const frame = mountFrame()

    expect(frame.hasAttribute('data-layout-mode')).toBe(false)
    expect(frame.hasAttribute('data-dock-lane')).toBe(false)
  })

  test('sets the layout flags from the answer', async () => {
    const frame = mountFrame()

    report(measurementOf(800))
    await nextTick()

    expect(frame.getAttribute('data-layout-mode')).toBe('side-dock')
    expect(frame.getAttribute('data-dock-lane')).toBe('app')
    expect(frame.hasAttribute('data-top-status-bar')).toBe(false)
    expect(frame.hasAttribute('data-camera-corner')).toBe(false)
  })

  test('renders its slot', () => {
    startContext()
    wrapper = mount(Frame, {
      attachTo: document.body,
      slots: { default: '<span data-testid="frame-child" />' }
    })

    expect(wrapper.find('[data-testid="frame-child"]').exists()).toBe(true)
  })
})

describe('frame.css regions at zero insets', () => {
  test('no flags: default padding, no dock lane, no dock clearance', () => {
    const frame = mountFrame()

    expect(regions(frame)).toEqual({
      header: 76,
      dock_lane: 0,
      dock_clearance: 0,
      padding: 14,
      start: 14,
      end: 14,
      max: 'none'
    })
  })

  test('bottom-dock: default padding, dock clearance 55 + max(14, 6)', async () => {
    const frame = await mountFrameAt(400)

    expect(regions(frame)).toEqual({
      header: 76,
      dock_lane: 0,
      dock_clearance: 69,
      padding: 14,
      start: 14,
      end: 14,
      max: 'none'
    })
  })

  test('side-dock with the app lane: padding 28, end pads past the 107px lane', async () => {
    const frame = await mountFrameAt(800)

    expect(regions(frame)).toEqual({
      header: 76,
      dock_lane: 107,
      dock_clearance: 0,
      padding: 28,
      start: 28,
      end: 28 + 107,
      max: 'none'
    })
  })

  test('desktop: padding 56, 1570 cap, no gutter while the viewport is within the cap', async () => {
    const frame = await mountFrameAt(1400)

    expect(regions(frame)).toEqual({
      header: 76,
      dock_lane: 0,
      dock_clearance: 0,
      padding: 56,
      start: 56,
      end: 56,
      max: '1570px'
    })
  })

  describe('wider than the cap', () => {
    beforeEach(async () => {
      await page.viewport(1800, 900)
    })

    afterEach(async () => {
      await page.viewport(414, 896)
    })

    test('desktop: content is centred by a 115px gutter each side', async () => {
      const frame = await mountFrameAt(1800)

      expect(regions(frame)).toMatchObject({
        padding: 56,
        start: 56 + 115,
        end: 56 + 115,
        max: '1570px'
      })
    })
  })
})
