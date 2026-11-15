import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { userEvent } from 'vite-plus/test/browser'
import UiTooltip from '@/components/ui-kit/tooltip.vue'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'

vi.mock('@floating-ui/vue', () => ({
  useFloating: vi.fn(() => ({
    floatingStyles: { value: {} },
    update: vi.fn()
  })),
  flip: vi.fn(() => ({})),
  offset: vi.fn(() => ({})),
  autoUpdate: vi.fn(() => () => {})
}))

vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: vi.fn(() => ({ value: false }))
}))

function mountTooltip(props = {}, slots = {}, attrs = {}) {
  return mount(UiTooltip, {
    props: { text: 'hello', ...props },
    attrs,
    slots: { default: '<span data-testid="trigger-label">trigger</span>', ...slots },
    attachTo: document.body
  })
}

async function dispatchPointer(wrapper, type, pointerType) {
  wrapper.element.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType })
  )
  await flushPromises()
}

function tooltipExists() {
  return document.body.querySelector('[data-testid="ui-tooltip"]') !== null
}

describe('UiTooltip', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    mountOverlayLayers()
  })

  test('the tooltip lands in the toasts layer', async () => {
    const wrapper = mountTooltip()

    await dispatchPointer(wrapper, 'pointerenter', 'mouse')

    const layer = document.body.querySelector('[data-testid="overlay-layer-toasts"]')
    expect(layer.querySelector('[data-testid="ui-tooltip"]')).not.toBeNull()
    wrapper.unmount()
  })

  describe('pointer activation', () => {
    test('pointerenter with mouse activates the tooltip', async () => {
      const wrapper = mountTooltip()

      await dispatchPointer(wrapper, 'pointerenter', 'mouse')

      expect(tooltipExists()).toBe(true)
      wrapper.unmount()
    })

    test('pointerenter with touch does NOT activate the tooltip', async () => {
      const wrapper = mountTooltip()

      await dispatchPointer(wrapper, 'pointerenter', 'touch')

      expect(tooltipExists()).toBe(false)
      wrapper.unmount()
    })

    test('pointerenter with pen does NOT activate the tooltip', async () => {
      const wrapper = mountTooltip()

      await dispatchPointer(wrapper, 'pointerenter', 'pen')

      expect(tooltipExists()).toBe(false)
      wrapper.unmount()
    })

    test('pointerleave with mouse deactivates the tooltip', async () => {
      const wrapper = mountTooltip()

      await dispatchPointer(wrapper, 'pointerenter', 'mouse')
      expect(tooltipExists()).toBe(true)

      await dispatchPointer(wrapper, 'pointerleave', 'mouse')
      expect(tooltipExists()).toBe(false)
      wrapper.unmount()
    })

    test('pointerleave with touch does not affect mouse-activated state', async () => {
      const wrapper = mountTooltip()

      await dispatchPointer(wrapper, 'pointerenter', 'mouse')
      expect(tooltipExists()).toBe(true)

      await dispatchPointer(wrapper, 'pointerleave', 'touch')
      expect(tooltipExists()).toBe(true)
      wrapper.unmount()
    })
  })

  describe('focus activation', () => {
    const BUTTON_SLOT = { default: '<button data-testid="trigger-button">trigger</button>' }

    test('keyboard focus onto the trigger shows the tooltip', async () => {
      const wrapper = mountTooltip({}, BUTTON_SLOT)

      await userEvent.keyboard('{Tab}')
      await flushPromises()

      expect(document.activeElement).toBe(
        document.body.querySelector('[data-testid="trigger-button"]')
      )
      expect(tooltipExists()).toBe(true)
      wrapper.unmount()
    })

    test('programmatic focus after a pointer interaction does not show the tooltip', async () => {
      const outside = document.createElement('button')
      outside.dataset.testid = 'outside-button'
      document.body.appendChild(outside)
      const wrapper = mountTooltip({}, BUTTON_SLOT)
      const button = document.body.querySelector('[data-testid="trigger-button"]')

      await userEvent.click(outside)
      button.focus()
      await flushPromises()

      expect(document.activeElement).toBe(button)
      expect(tooltipExists()).toBe(false)
      wrapper.unmount()
    })
  })

  describe('suppress', () => {
    test('suppress=true keeps the tooltip hidden even when activated by mouse', async () => {
      const wrapper = mountTooltip({ suppress: true })

      await dispatchPointer(wrapper, 'pointerenter', 'mouse')

      expect(tooltipExists()).toBe(false)
      wrapper.unmount()
    })
  })

  describe('overlay chrome — always renders, never accent', () => {
    test('popover carries data-station="float" and no data-palette regardless of trigger attrs', async () => {
      const wrapper = mountTooltip({}, {}, { 'data-palette': 'danger' })
      await dispatchPointer(wrapper, 'pointerenter', 'mouse')

      const popover = document.body.querySelector('[data-testid="ui-tooltip"]')
      expect(popover.getAttribute('data-station')).toBe('float')
      expect(popover.getAttribute('data-palette')).toBeNull()
      wrapper.unmount()
    })
  })

  describe('max_chars / is_multiline', () => {
    test('max_chars defaults to 32 and sets maxWidth to 32ch', async () => {
      const wrapper = mountTooltip({ text: 'short' })
      await dispatchPointer(wrapper, 'pointerenter', 'mouse')

      const popover = document.body.querySelector('[data-testid="ui-tooltip"]')
      expect(popover.style.maxWidth).toBe('32ch')
      wrapper.unmount()
    })

    test('data-multiline is "false" when text.length <= max_chars', async () => {
      const wrapper = mountTooltip({ text: 'short text' })
      await dispatchPointer(wrapper, 'pointerenter', 'mouse')

      const popover = document.body.querySelector('[data-testid="ui-tooltip"]')
      expect(popover.getAttribute('data-multiline')).toBe('false')
      wrapper.unmount()
    })

    test('data-multiline is "true" when text.length > max_chars', async () => {
      const long_text = 'a'.repeat(40)
      const wrapper = mountTooltip({ text: long_text })
      await dispatchPointer(wrapper, 'pointerenter', 'mouse')

      const popover = document.body.querySelector('[data-testid="ui-tooltip"]')
      expect(popover.getAttribute('data-multiline')).toBe('true')
      wrapper.unmount()
    })

    test('a custom max_chars is respected for both maxWidth and the multiline threshold', async () => {
      const text = 'a'.repeat(10)
      const wrapper = mountTooltip({ text, max_chars: 8 })
      await dispatchPointer(wrapper, 'pointerenter', 'mouse')

      const popover = document.body.querySelector('[data-testid="ui-tooltip"]')
      expect(popover.style.maxWidth).toBe('8ch')
      // text.length (10) > max_chars (8) → multiline
      expect(popover.getAttribute('data-multiline')).toBe('true')
      wrapper.unmount()
    })

    test('a custom max_chars that exceeds text.length resolves data-multiline to "false"', async () => {
      const text = 'a'.repeat(10)
      const wrapper = mountTooltip({ text, max_chars: 20 })
      await dispatchPointer(wrapper, 'pointerenter', 'mouse')

      const popover = document.body.querySelector('[data-testid="ui-tooltip"]')
      expect(popover.getAttribute('data-multiline')).toBe('false')
      wrapper.unmount()
    })
  })
})
