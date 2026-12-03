import '@/styles/main.css'

import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { h } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { page } from 'vite-plus/test/browser/context'

vi.mock('@/utils/animations/overlay', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    playEnter: vi.fn(() => completingAnimation()),
    playLeave: vi.fn(() => completingAnimation())
  }
})

import { createLayoutContext } from '@/layout-context/context'
import { createWebMeasurer } from '@/layout-context/measurers/web'
import AppWindowComponent from '@/components/layout-kit/app-window/index.vue'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { MountableOverlayLayer } from '@tests/support/overlay/layer/mountable-overlay-layer'
import { AppWindow } from '@tests/support/components/layout-kit/app-window/app-window'

const RESTING_VIEWPORT = [414, 896]
const WIDE_TALL = [1000, 1000]
const WIDE_SHORT = [1000, 600]
const NARROW = [500, 1000]

let wrapper
let measurer

function surface() {
  return new MountableOverlayLayer().root.element
}

function windowShadow() {
  return getComputedStyle(new AppWindow(new MountableOverlayLayer()).container.element).boxShadow
}

async function resizeTo([width, height], expectedPlacement, expectedFlush) {
  await page.viewport(width, height)
  await vi.waitFor(() => {
    expect(surface().dataset.placement).toBe(expectedPlacement)
    expect(surface().hasAttribute('data-sheet-flush')).toBe(expectedFlush)
  })
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  mountOverlayLayers()
})

afterEach(async () => {
  wrapper?.unmount()
  wrapper = undefined
  removeOverlayLayers()
  measurer?.stop()
  measurer = undefined
  await page.viewport(...RESTING_VIEWPORT)
})

describe('a real overlay layer holding an app window under a real resize', () => {
  test('height alone sheets the layer, width flushes it, and growing back restores both', async () => {
    await page.viewport(...WIDE_TALL)
    await vi.waitFor(() => expect(window.innerWidth).toBe(WIDE_TALL[0]))
    measurer = createWebMeasurer()
    createLayoutContext(measurer)
    wrapper = MountableOverlayLayer.mount({
      attachTo: document.body,
      props: {
        open: true,
        weight: 'modal',
        placement: { base: 'center', sheet_below: '160x208' }
      },
      slots: { default: () => h(AppWindowComponent) },
      global: { stubs: { transition: false } }
    })
    await flushPromises()

    expect(surface().dataset.placement).toBe('center')
    expect(surface().hasAttribute('data-sheet-flush')).toBe(false)
    expect(windowShadow()).toContain('6px 6px')

    await resizeTo(WIDE_SHORT, 'sheet', false)

    expect(surface().dataset.placement).toBe('sheet')
    expect(surface().hasAttribute('data-sheet-flush')).toBe(false)
    expect(windowShadow()).toContain('6px 6px')

    await resizeTo(NARROW, 'sheet', true)

    expect(surface().dataset.placement).toBe('sheet')
    expect(surface().hasAttribute('data-sheet-flush')).toBe(true)
    expect(windowShadow()).not.toContain('6px 6px')
    expect(windowShadow()).toContain('1px 0px 0px 0px')

    await resizeTo(WIDE_TALL, 'center', false)

    expect(surface().dataset.placement).toBe('center')
    expect(surface().hasAttribute('data-sheet-flush')).toBe(false)
    expect(windowShadow()).toContain('6px 6px')
  })
})
