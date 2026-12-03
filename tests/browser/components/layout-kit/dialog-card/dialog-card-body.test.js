import { describe, test, expect, afterEach } from 'vite-plus/test'
import { enableAutoUnmount } from '@vue/test-utils'
import { slotStub } from '@tests/helpers/slot-stub'
import { DialogCardBody } from '@tests/support/components/layout-kit/dialog-card/dialog-card-body/dialog-card-body'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// ── Helpers ───────────────────────────────────────────────────────────────────

enableAutoUnmount(afterEach)

function bodyOptions(props = {}) {
  return {
    props,
    attachTo: document.body,
    slots: { default: slotStub('body-content', 'content') }
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('DialogCardBody', () => {
  describe('always self-scrolls and forwards bleed onto the region', () => {
    test('the body always self-scrolls — no scroll_target prop exists to override it', () => {
      const body = DialogCardBody.mount(bodyOptions())
      expect(body.root.attributes('data-scroll')).toBe('self')
    })

    test('carries no data-overflow-bleed attribute on the region root by default', () => {
      const body = DialogCardBody.mount(bodyOptions())
      expect(body.root.attributes('data-overflow-bleed')).toBeUndefined()
    })

    test('sets data-overflow-bleed on the region root when enabled', () => {
      const body = DialogCardBody.mount(bodyOptions({ overflow_bleed: true }))
      expect(body.root.attributes('data-overflow-bleed')).toBe('true')
    })

    test('forwards overflow_bleed onto the scroller class (bleed padding)', () => {
      const body = DialogCardBody.mount(bodyOptions({ overflow_bleed: true }))
      expect(body.scroller.classes()).toContain('px-2.5')
      expect(body.scroller.classes()).toContain('-mx-2.5')
    })

    test('omits the bleed padding classes on the scroller by default', () => {
      const body = DialogCardBody.mount(bodyOptions())
      expect(body.scroller.classes()).not.toContain('px-2.5')
    })
  })

  test('the scroller carries the bottom-padding class regardless of bleed', () => {
    const body = DialogCardBody.mount(bodyOptions())
    expect(body.scroller.classes()).toContain('pb-(--dialog-body-pb,var(--dialog-px))')
  })

  test('renders default slot content inside the scroller', () => {
    const body = DialogCardBody.mount(bodyOptions())
    expect(SlotProbe.in(() => body.scroller, 'body-content').root.exists()).toBe(true)
  })

  // Regression guard: scroll must stay internal to the body — never handed off
  // to the overlay-surface via a `--scroll-overflow` override. Asserts the
  // scroller's real computed overflow, not the reverted class string, so any
  // future spelling of the same hand-off is caught too.

  test('the scroller keeps its own overflow-y: auto — never handed off via --scroll-overflow', () => {
    const body = DialogCardBody.mount(bodyOptions())
    expect(getComputedStyle(body.scroller.element).overflowY).toBe('auto')
  })
})
