import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { enableAutoUnmount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { h, ref } from 'vue'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

enableAutoUnmount(afterEach)

function headerOptions(props = {}, viewport = 'desktop', slots = {}) {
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
        [OVERLAY_CONTEXT_KEY]: makeOverlayContext()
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

function startAndCenterTops(props) {
  const center = () => h('div', { 'data-testid': 'tall-center', style: 'height: 120px' })
  const start = () => h('div', { style: 'height: 40px; width: 40px' })
  const header = DialogCardHeader.mount(headerOptions(props, 'desktop', { start, center }))
  const center_box = SlotProbe.in(header, 'tall-center').root.element.getBoundingClientRect()
  const start_box = header.start.element.getBoundingClientRect()

  return { start: start_box.top, center: center_box.top }
}
