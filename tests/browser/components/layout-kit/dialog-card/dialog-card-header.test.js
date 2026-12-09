import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { enableAutoUnmount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { h, nextTick, ref, shallowRef } from 'vue'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { dialogCardLaneKey } from '@/components/layout-kit/dialog-card/dialog-card-lane'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'
import { DialogCardClose } from '@tests/support/components/layout-kit/dialog-card/dialog-card-close/dialog-card-close'

enableAutoUnmount(afterEach)

function headerOptions(props = {}, viewport = 'desktop', slots = {}, lane = undefined) {
  const host = document.createElement('div')
  host.style.setProperty('--dialog-px', '32px')
  host.style.setProperty('--header-height', '56px')
  document.body.append(host)

  return {
    props,
    slots,
    attachTo: host,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      provide: {
        [dialogCardViewportKey]: ref(viewport),
        [OVERLAY_CONTEXT_KEY]: makeOverlayContext(),
        ...(lane ? { [dialogCardLaneKey]: lane } : {})
      }
    }
  }
}

describe('DialogCardHeader layout', () => {
  test('pads by the dialog inset on desktop', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'x' }, 'desktop'))
    const style = getComputedStyle(header.root.element)

    expect(style.paddingLeft).toBe('32px')
    expect(style.paddingRight).toBe('32px')
    expect(style.paddingTop).toBe('32px')
  })

  test('takes the header height and no side padding on mobile', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'x' }, 'mobile'))
    const style = getComputedStyle(header.root.element)

    expect(style.height).toBe('56px')
    expect(style.paddingLeft).toBe('0px')
    expect(style.paddingRight).toBe('0px')
  })

  test('grows past the header height on mobile when its content is taller', () => {
    const center = () => h('div', { style: 'height: 120px' })
    const header = DialogCardHeader.mount(headerOptions({}, 'mobile', { center }))

    expect(header.root.element.getBoundingClientRect().height).toBeGreaterThanOrEqual(120)
  })

  test('pads its top by the dialog inset on mobile when aligned to start', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'x', align: 'start' }, 'mobile'))

    expect(getComputedStyle(header.root.element).paddingTop).toBe('32px')
  })

  test('stays in flow by default', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'x' }))
    expect(getComputedStyle(header.root.element).position).not.toBe('absolute')
  })

  test('floats out of flow when floating', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'x', floating: true }))
    expect(getComputedStyle(header.root.element).position).toBe('absolute')
  })

  test('centres the center slot between the start and end columns', () => {
    const center = () => h('div', { 'data-testid': 'custom-center', style: 'width: 40px' })
    const header = DialogCardHeader.mount(headerOptions({}, 'desktop', { center }))
    const header_box = header.root.element.getBoundingClientRect()
    const center_box = SlotProbe.in(header, 'custom-center').root.element.getBoundingClientRect()

    const header_mid = header_box.left + header_box.width / 2
    const center_mid = center_box.left + center_box.width / 2

    expect(Math.abs(center_mid - header_mid)).toBeLessThan(1)
  })

  test('centres the start column beside a taller center slot by default', () => {
    const { start, center } = startAndCenterTops({})

    expect(start).toBeGreaterThan(center)
  })

  test('lines the start column up with the top of the center slot when aligned to start', () => {
    const { start, center } = startAndCenterTops({ align: 'start' })

    expect(start).toBe(center)
  })
})

describe('DialogCardHeader lane rail', () => {
  const keys = {
    start: () => h('button', { 'data-testid': 'start-key', style: 'width: 40px; height: 40px' }),
    end: () => h('button', { 'data-testid': 'end-key', style: 'width: 40px; height: 40px' })
  }

  function laneOf(is_active) {
    return { active: ref(is_active), end_keys: shallowRef(null) }
  }

  function mountWith(lane, slots = keys) {
    return DialogCardHeader.mount(headerOptions({ title: 'x' }, 'mobile', slots, lane))
  }

  function railOf(header) {
    return header.lane.element.getBoundingClientRect()
  }

  test('drops the header height and pads the top by the dialog inset under a lane', () => {
    const header = mountWith(laneOf(true))
    const style = getComputedStyle(header.root.element)

    expect(style.paddingTop).toBe('32px')
    expect(style.minHeight).toBe('0px')
  })

  test('keeps the header height on mobile without a lane', () => {
    const header = mountWith(laneOf(false))

    expect(getComputedStyle(header.root.element).minHeight).toBe('56px')
  })

  test('lays the keys out in the title row without a lane', () => {
    const header = mountWith(undefined)

    expect(getComputedStyle(header.lane.element).display).toBe('contents')
    expect(SlotProbe.in(() => header.start, 'start-key').root.exists()).toBe(true)
    expect(SlotProbe.in(() => header.end, 'end-key').root.exists()).toBe(true)
  })

  test('puts the start key left of the title and the end key right of it while inactive', () => {
    const header = mountWith(laneOf(false))
    const start = header.start.element.getBoundingClientRect()
    const end = header.end.element.getBoundingClientRect()
    const title = header.title.element.getBoundingClientRect()

    expect(getComputedStyle(header.lane.element).display).toBe('contents')
    expect(start.right).toBeLessThanOrEqual(title.left)
    expect(end.left).toBeGreaterThanOrEqual(title.right)
  })

  test('stacks the start key above the end key in the rail while active', () => {
    const header = mountWith(laneOf(true))
    const start = header.start.element.getBoundingClientRect()
    const end = header.end.element.getBoundingClientRect()

    expect(getComputedStyle(header.lane.element).position).toBe('absolute')
    expect(getComputedStyle(header.lane.element).flexDirection).toBe('column')
    expect(start.bottom).toBeLessThanOrEqual(end.top)
  })

  test('keeps the title centred on the header while the keys sit in the rail', () => {
    const header = mountWith(laneOf(true))
    const header_box = header.root.element.getBoundingClientRect()
    const title = header.title.element.getBoundingClientRect()

    const header_mid = header_box.left + header_box.width / 2
    const title_mid = title.left + title.width / 2

    expect(Math.abs(title_mid - header_mid)).toBeLessThan(1)
    expect(header.title.text()).toBe('x')
  })

  test('keeps the default close key in the rail while active', () => {
    const header = mountWith(laneOf(true), {})

    expect(new DialogCardClose(() => header.lane).close.exists()).toBe(true)
  })

  test('hands the end key group to the lane', () => {
    const lane = laneOf(true)
    const header = mountWith(lane)

    expect(lane.end_keys.value).toBe(header.end.element)
  })

  test('keeps the same key nodes when the lane turns off', async () => {
    const lane = laneOf(true)
    const header = mountWith(lane)
    const key = SlotProbe.in(() => header.start, 'start-key').root.element

    lane.active.value = false
    await nextTick()

    expect(SlotProbe.in(() => header.start, 'start-key').root.element).toBe(key)
    expect(getComputedStyle(header.lane.element).display).toBe('contents')
    expect(railOf(header).width).toBe(0)
  })
})

function startAndCenterTops(props) {
  const center = () => h('div', { 'data-testid': 'tall-center', style: 'height: 120px' })
  const start = () => h('div', { style: 'height: 40px; width: 40px' })
  const header = DialogCardHeader.mount(headerOptions(props, 'desktop', { start, center }))
  const center_box = SlotProbe.in(header, 'tall-center').root.element.getBoundingClientRect()
  const start_box = header.start.element.getBoundingClientRect()

  return { start: start_box.top, center: center_box.top }
}
