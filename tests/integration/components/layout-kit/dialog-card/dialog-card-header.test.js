import { describe, test, expect, vi } from 'vite-plus/test'
import { createTestingPinia } from '@pinia/testing'
import { h, ref } from 'vue'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { slotStub } from '@tests/helpers/slot-stub'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// ── Helpers ───────────────────────────────────────────────────────────────────

function headerOptions(props = {}, slots = {}, { dismiss = vi.fn(), viewport = 'desktop' } = {}) {
  return {
    props,
    slots,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      provide: {
        [dialogCardViewportKey]: ref(viewport),
        [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss })
      }
    }
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('DialogCardHeader', () => {
  // ── title ───────────────────────────────────────────────────────────────────

  test('renders the title text', () => {
    const header = DialogCardHeader.mount(headerOptions({ title: 'My Deck' }))
    expect(header.title.text()).toBe('My Deck')
  })

  test('renders an empty title when none is passed', () => {
    const header = DialogCardHeader.mount(headerOptions())
    expect(header.title.text()).toBe('')
  })

  test('falls back to the close button when no start slot is given', () => {
    const header = DialogCardHeader.mount(headerOptions())
    expect(header.start_close.exists()).toBe(true)
  })

  test('a start slot replaces the close button', () => {
    const header = DialogCardHeader.mount(
      headerOptions({}, { start: slotStub('custom-start', undefined, 'button') })
    )
    expect(SlotProbe.in(header, 'custom-start').root.exists()).toBe(true)
    expect(header.close.exists()).toBe(false)
  })

  test('the fallback close button dismisses the layer', async () => {
    const dismiss = vi.fn()
    const header = DialogCardHeader.mount(headerOptions({}, {}, { dismiss }))
    await header.close.trigger('click')
    expect(dismiss).toHaveBeenCalledTimes(1)
  })

  test('marks itself data-floating when floating', () => {
    const header = DialogCardHeader.mount(headerOptions({ floating: true }))
    expect(header.root.attributes('data-floating')).toBe('true')
  })

  test('carries no data-floating by default', () => {
    const header = DialogCardHeader.mount(headerOptions())
    expect(header.root.attributes('data-floating')).toBeUndefined()
  })

  // ── slots ───────────────────────────────────────────────────────────────────

  test('renders the start slot content', () => {
    const header = DialogCardHeader.mount(
      headerOptions({}, { start: () => h('button', { 'data-testid': 'start-btn' }) })
    )
    expect(SlotProbe.in(() => header.start, 'start-btn').root.exists()).toBe(true)
  })

  test('renders the end slot content', () => {
    const header = DialogCardHeader.mount(
      headerOptions({}, { end: slotStub('end-btn', undefined, 'button') })
    )
    expect(SlotProbe.in(() => header.end, 'end-btn').root.exists()).toBe(true)
  })

  test('a center slot replaces the title', () => {
    const header = DialogCardHeader.mount(
      headerOptions({ title: 'My Deck' }, { center: slotStub('custom-center') })
    )
    expect(SlotProbe.in(header, 'custom-center').root.exists()).toBe(true)
    expect(header.title.exists()).toBe(false)
  })

  test('renders nothing in the end slot when not provided', () => {
    const header = DialogCardHeader.mount(headerOptions())
    expect(header.end.text()).toBe('')
  })

  // ── after slot ────────────────────────────────────────────────

  test('renders the after slot content when provided', () => {
    const header = DialogCardHeader.mount(headerOptions({}, { after: slotStub('after-content') }))
    expect(SlotProbe.in(() => header.after, 'after-content').root.exists()).toBe(true)
  })

  test('renders no after strip element at all when the slot is not provided', () => {
    const header = DialogCardHeader.mount(headerOptions())
    expect(header.after.exists()).toBe(false)
  })

  test('the after wrapper is relative, so an absolutely-positioned child anchors to it', () => {
    const header = DialogCardHeader.mount(headerOptions({}, { after: slotStub('after-content') }))
    expect(header.after.classes()).toContain('relative')
  })

  test('the after wrapper caps and centres its content to --content-grid-max-width', () => {
    const header = DialogCardHeader.mount(headerOptions({}, { after: slotStub('after-content') }))
    const classes = header.after.classes()
    expect(classes).toContain('max-w-(--content-grid-max-width)')
    expect(classes).toContain('mx-auto')
  })
})
