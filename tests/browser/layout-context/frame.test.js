import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser'
import { createTestingPinia } from '@pinia/testing'
import { nextTick } from 'vue'
import { createLayoutContext } from '@/layout-context/context'
import { dockGeometry } from '@/layout-context/dock-geometry'
import { measurementOf } from '@tests/helpers/layout-measurement'
import { LayoutFrame } from '@tests/support/layout-context/frame/layout-frame'
import { Button } from '@tests/support/components/ui-kit/button/button'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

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

function mountFrame() {
  startContext()
  wrapper = LayoutFrame.mount({ attachTo: document.body })
  return wrapper.root.element
}

async function mountFrameAt(width, insets) {
  const frame = mountFrame()
  report(measurementOf(width, insets))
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
    max: probe(frame, 'max-width: var(--frame-max)').maxWidth,
    gutter: probe(frame, 'padding-left: var(--frame-gutter)').paddingLeft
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
    wrapper = LayoutFrame.mount({
      attachTo: document.body,
      slots: { default: '<span data-testid="frame-child" />' }
    })

    expect(SlotProbe.in(wrapper, 'frame-child').exists).toBe(true)
  })
})

describe('LayoutFrame — published dock geometry', () => {
  const published = (frame, name) => frame.style.getPropertyValue(name)

  test('publishes no dock geometry before the first report', () => {
    const frame = mountFrame()

    expect(published(frame, '--dock-box-top')).toBe('')
    expect(published(frame, '--dock-prev-box-top')).toBe('')
  })

  test('publishes the dock box, lane and axis for an OS lane', async () => {
    const frame = await mountFrameAt(800, { right: 84, bottom: 21 })

    expect(published(frame, '--dock-lane-width')).toBe('84px')
    expect(published(frame, '--dock-lane-clear')).toBe('84px')
    expect(published(frame, '--dock-lane-centre')).toBe('42px')
    expect(published(frame, '--dock-box-top')).toBe('76px')
    expect(published(frame, '--dock-box-bottom')).toBe('0px')
    expect(published(frame, '--dock-axis')).toBe('42px')
    expect(published(frame, '--dock-safe-bottom')).toBe('0px')
  })

  test('publishes the bottom inset as the safe bottom on a bottom dock', async () => {
    const frame = await mountFrameAt(400, { bottom: 34 })

    expect(published(frame, '--dock-safe-bottom')).toBe('34px')
  })

  test('the first layout publishes a zero move so the dock does not glide in', async () => {
    const frame = await mountFrameAt(800)

    expect(published(frame, '--dock-move')).toBe('0s')
  })

  test('publishes the outgoing box as --dock-prev-* after the layout changes', async () => {
    const frame = await mountFrameAt(800, { right: 84 })
    expect(published(frame, '--dock-prev-box-top')).toBe('')

    report(measurementOf(400, { bottom: 34 }))
    await vi.waitFor(() => expect(frame.getAttribute('data-layout-mode')).toBe('bottom-dock'))

    expect(published(frame, '--dock-prev-box-top')).toBe('76px')
    expect(published(frame, '--dock-prev-box-bottom')).toBe('0px')
    expect(published(frame, '--dock-prev-box-start')).not.toBe('')
    expect(published(frame, '--dock-prev-box-end')).toBe('0px')
    expect(published(frame, '--dock-prev-axis')).toBe('42px')
    expect(published(frame, '--dock-box-top')).toBe('0px')
  })

  test('publishes the outgoing lane width as --dock-prev-lane-width', async () => {
    const frame = await mountFrameAt(800, { right: 84 })
    const outgoing_lane_width = published(frame, '--dock-lane-width')
    expect(published(frame, '--dock-prev-lane-width')).toBe('')

    report(measurementOf(400, { bottom: 34 }))
    await vi.waitFor(() => expect(frame.getAttribute('data-layout-mode')).toBe('bottom-dock'))

    expect(outgoing_lane_width).not.toBe('0px')
    expect(published(frame, '--dock-prev-lane-width')).toBe(outgoing_lane_width)
    expect(published(frame, '--dock-lane-width')).toBe('0px')
  })

  test('publishes the outgoing safe bottom and sizes the previous bottom dock from it', async () => {
    const frame = await mountFrameAt(400, { bottom: 34 })
    expect(published(frame, '--dock-prev-safe-bottom')).toBe('')

    report(measurementOf(800, { right: 84 }))
    await vi.waitFor(() => expect(frame.getAttribute('data-layout-mode')).toBe('side-dock'))

    expect(published(frame, '--dock-prev-safe-bottom')).toBe('34px')
    expect(published(frame, '--dock-safe-bottom')).toBe('0px')
    expect(probe(frame, 'height: var(--bottom-dock-prev-height)').height).toBe(91)
    expect(probe(frame, 'height: var(--bottom-dock-height)').height).toBe(65)
  })
})

describe('LayoutFrame — bottom dock key height', () => {
  test('frame.css and dock-geometry match the ui-kit lg button height', async () => {
    const frame = await mountFrameAt(400, { bottom: 34 })
    const button = Button.mount({
      props: { size: 'lg' },
      attachTo: frame,
      global: { plugins: [createTestingPinia({ createSpy: vi.fn })] }
    })
    const button_height = getComputedStyle(button.mounted().element)
      .getPropertyValue('--btn-height')
      .trim()
    const css_height = getComputedStyle(frame).getPropertyValue('--bottom-dock-key-height').trim()
    const geometry = dockGeometry({
      answer: { layout_mode: 'bottom-dock', dock_lane: 'none' },
      insets: { top: 0, right: 0, bottom: 34, left: 0 },
      viewport: { width: 400, height: 800 },
      status_chip: null,
      is_bottom_covered: false
    })
    button.unmount()

    expect(css_height).toBe(button_height)
    expect(`${geometry.bottom_dock_key_height}px`).toBe(button_height)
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
      max: '1570px',
      gutter: 0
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
      max: '1570px',
      gutter: 0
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
      max: '1570px',
      gutter: 0
    })
  })

  test('wide side-dock: same padding and lane as narrow, 1570 cap, no gutter while within the cap', async () => {
    const frame = await mountFrameAt(1400)

    expect(regions(frame)).toEqual({
      header: 76,
      dock_lane: 107,
      dock_clearance: 0,
      padding: 28,
      start: 28,
      end: 28 + 107,
      max: '1570px',
      gutter: 0
    })
  })

  describe('wider than the cap', () => {
    beforeEach(async () => {
      await page.viewport(1800, 900)
    })

    afterEach(async () => {
      await page.viewport(414, 896)
    })

    test('side-dock: a 115px gutter each side is added to the start and end', async () => {
      const frame = await mountFrameAt(1800)

      expect(regions(frame)).toMatchObject({
        padding: 28,
        start: 28 + 115,
        end: 28 + 107 + 115,
        max: '1570px',
        gutter: 115
      })
    })
  })
})
