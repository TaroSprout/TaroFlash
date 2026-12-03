import { describe, test, expect, afterEach, vi, beforeEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { nextTick } from 'vue'
import { motionStoreStub } from '@tests/fixtures/motion'
import { SummarySelectButton } from '@tests/support/views/study-session/sections/session-summary/summary-select-button/summary-select-button.js'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const mounted_wrappers = []

function mountButton(props = {}) {
  const wrapper = SummarySelectButton.mount({ props })
  mounted_wrappers.push(wrapper)
  return wrapper
}

function hover(el) {
  el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
}

beforeEach(mountOverlayLayers)

describe('SummarySelectButton', () => {
  // A hovered icon-only button Teleports its tooltip label to document.body —
  // leave a stale hover mounted and it leaks into the next test.
  afterEach(() => {
    while (mounted_wrappers.length > 0) mounted_wrappers.pop().unmount()
  })

  test('renders the select button', () => {
    const wrapper = mountButton()
    expect(wrapper.button.exists()).toBe(true)
  })

  test('defaults to not-selecting (data-check icon, "Select" tooltip)', async () => {
    const wrapper = mountButton()
    const button = wrapper.button
    hover(button.element)
    await nextTick()

    const tooltip = wrapper.tooltip.root.element
    expect(tooltip?.textContent).toContain('Select')
  })

  test('is_selecting=true shows the "Done" tooltip instead', async () => {
    const wrapper = mountButton({ is_selecting: true })
    const button = wrapper.button
    hover(button.element)
    await nextTick()

    const tooltip = wrapper.tooltip.root.element
    expect(tooltip?.textContent).toContain('Done')
    expect(tooltip?.textContent).not.toContain('Select')
  })

  test('emits "press" on click regardless of is_selecting', async () => {
    const wrapper = mountButton({ is_selecting: true })
    await wrapper.button.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })
})
