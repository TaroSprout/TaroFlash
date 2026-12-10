import { describe, test, expect, afterEach, vi, beforeEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { nextTick } from 'vue'
import { SessionHeaderNavButton } from '@tests/support/views/study-session/sections/session-header-nav-button/session-header-nav-button.js'
import { Tooltip } from '@tests/support/components/ui-kit/tooltip/tooltip.js'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const mounted_wrappers = []

function mountButton(props = {}) {
  const wrapper = SessionHeaderNavButton.mount({ props })
  mounted_wrappers.push(wrapper)
  return wrapper
}

function hover(el) {
  el.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
}

beforeEach(mountOverlayLayers)

describe('SessionHeaderNavButton', () => {
  // A hovered icon-only button Teleports its tooltip label to document.body;
  // leaving a wrapper mounted (hover state never resets) leaks that node into
  // the next test, so every wrapper is unmounted between tests.
  afterEach(() => {
    while (mounted_wrappers.length > 0) mounted_wrappers.pop().unmount()
  })

  // ── mode → matching data-testid ──────────────────────────────

  test('mode="close" renders session-header__close only', () => {
    const wrapper = mountButton({ mode: 'close' })
    expect(wrapper.close.exists()).toBe(true)
    expect(wrapper.back.exists()).toBe(false)
  })

  test('mode="back" renders session-header__back only', () => {
    const wrapper = mountButton({ mode: 'back' })
    expect(wrapper.back.exists()).toBe(true)
    expect(wrapper.close.exists()).toBe(false)
  })

  test('mode="stop" renders session-header__stop only', () => {
    const wrapper = mountButton({ mode: 'stop' })
    expect(wrapper.stop.exists()).toBe(true)
    expect(wrapper.close.exists()).toBe(false)
    expect(wrapper.back.exists()).toBe(false)
  })

  test('defaults to "close" when no mode prop is given', () => {
    const wrapper = mountButton()
    expect(wrapper.close.exists()).toBe(true)
  })

  // ── every mode emits a single "press" ────────────────────────

  test('mode="close" emits "press" on click', async () => {
    const wrapper = mountButton({ mode: 'close' })
    await wrapper.close.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  test('mode="back" emits "press" on click', async () => {
    const wrapper = mountButton({ mode: 'back' })
    await wrapper.back.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  test('mode="stop" emits "press" on click', async () => {
    const wrapper = mountButton({ mode: 'stop' })
    await wrapper.stop.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  // ── icon-only tooltip label text ───────────────────────────────────────────
  // close/back render icon-only, so their label only mounts into the tooltip
  // on hover — hover to exercise the translated label text.

  test('mode="close" tooltip shows the translated close label on hover', async () => {
    const wrapper = mountButton({ mode: 'close' })
    hover(wrapper.close.element)
    await nextTick()

    const tooltip = new Tooltip(null).root.element
    expect(tooltip?.textContent).toContain('Close')
  })

  test('mode="back" tooltip shows the translated back label on hover', async () => {
    const wrapper = mountButton({ mode: 'back' })
    hover(wrapper.back.element)
    await nextTick()

    const tooltip = new Tooltip(null).root.element
    expect(tooltip?.textContent).toContain('Back')
  })

  test('mode="stop" tooltip shows the translated stop label on hover', async () => {
    const wrapper = mountButton({ mode: 'stop' })
    hover(wrapper.stop.element)
    await nextTick()

    const tooltip = new Tooltip(null).root.element
    expect(tooltip?.textContent).toContain('End session')
  })
})
