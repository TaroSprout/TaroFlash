import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser/context'
import { shallowMount } from '@vue/test-utils'
import OverlaySurface from '@/components/overlay/overlay-surface/index.vue'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

function mountSurface(props = {}, { attach = false } = {}) {
  return shallowMount(OverlaySurface, {
    props,
    ...(attach ? { attachTo: document.body } : {}),
    global: {
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
    }
  })
}

const DEFAULT_VIEWPORT = [414, 896]

afterEach(async () => {
  await page.viewport(...DEFAULT_VIEWPORT)
})

describe('OverlaySurface', () => {
  // ── full_bleed opts a surface out of the top gutter ────────────
  // Default keeps the downgraded top gutter (dialog windows, popups); a
  // full-bleed caller (dialog-card) drops it so content reaches the
  // viewport's top edge once downgraded.

  describe('full_bleed', () => {
    test('defaults to false — keeps the overlay-downgrade top-gutter padding once downgraded', async () => {
      await page.viewport(1200, 500)
      const wrapper = mountSurface({ sheet_at: 'collection-create' }, { attach: true })
      expect(getComputedStyle(wrapper.element).paddingTop).toBe('16px')
      wrapper.unmount()
    })

    test('true drops the overlay-downgrade top-gutter padding once downgraded', async () => {
      await page.viewport(1200, 500)
      const wrapper = mountSurface(
        { full_bleed: true, sheet_at: 'collection-create' },
        { attach: true }
      )
      expect(getComputedStyle(wrapper.element).paddingTop).toBe('0px')
      wrapper.unmount()
    })

    test('false explicitly keeps the top-gutter padding, same as the default', async () => {
      await page.viewport(1200, 500)
      const wrapper = mountSurface(
        { full_bleed: false, sheet_at: 'collection-create' },
        { attach: true }
      )
      expect(getComputedStyle(wrapper.element).paddingTop).toBe('16px')
      wrapper.unmount()
    })
  })

  describe('flush downgrade', () => {
    test('drops the top and side padding on a width-axis downgrade', () => {
      const wrapper = mountSurface({ sheet_at: 'collection-create' }, { attach: true })
      const style = getComputedStyle(wrapper.element)

      expect(style.paddingTop).toBe('0px')
      expect(style.paddingLeft).toBe('0px')
      wrapper.unmount()
    })
  })

  describe('sheet_at', () => {
    test.each(['dialog-sm', 'dialog-lg', 'collection-create', 'login', 'member-settings'])(
      'stamps %s on the surface as data-sheet-at',
      (point) => {
        const wrapper = mountSurface({ sheet_at: point })

        expect(wrapper.attributes('data-sheet-at')).toBe(point)
      }
    )

    test('stamps no data-sheet-at when no point is given', () => {
      const wrapper = mountSurface()

      expect(wrapper.attributes('data-sheet-at')).toBeUndefined()
    })
  })

  // ── keyboard ───────────────────────────────────────────────────

  describe('keyboard', () => {
    function mountWithKeyboard(props) {
      document.documentElement.style.setProperty('--keyboard-height', '300px')
      return mountSurface(props, { attach: true })
    }

    function cleanUp(wrapper) {
      wrapper.unmount()
      document.documentElement.style.removeProperty('--keyboard-height')
    }

    test('pads its bottom by --keyboard-height, gliding with it', () => {
      const wrapper = mountWithKeyboard({})
      const style = getComputedStyle(wrapper.element)

      expect(style.paddingBottom).toBe('300px')
      expect(style.transitionProperty).toBe('padding-bottom')
      expect(style.transitionDuration).toBe('0.25s')
      cleanUp(wrapper)
    })

    test('full_bleed pads its bottom by --keyboard-height alone, and still glides', () => {
      const wrapper = mountWithKeyboard({ full_bleed: true })
      const style = getComputedStyle(wrapper.element)

      expect(wrapper.classes()).toContain('pb-keyboard-only')
      expect(style.paddingBottom).toBe('300px')
      expect(style.transitionProperty).toBe('padding-bottom')
      expect(style.transitionDuration).toBe('0.25s')
      cleanUp(wrapper)
    })

    test('full_bleed pads nothing without a keyboard, leaving the safe-area inset to its content', () => {
      const wrapper = mountSurface({ full_bleed: true }, { attach: true })

      expect(getComputedStyle(wrapper.element).paddingBottom).toBe('0px')
      wrapper.unmount()
    })
  })

  // ── backdrop dismiss ───────────────────────────────────────────

  test('a self click routes through the overlay context dismiss', async () => {
    const dismiss = vi.fn()
    const wrapper = shallowMount(OverlaySurface, {
      global: { provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss }) } }
    })
    await wrapper.trigger('click')
    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(dismiss).toHaveBeenCalledWith('outside')
  })
})
