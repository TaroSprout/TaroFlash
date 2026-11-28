import { describe, test, expect, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { h, ref } from 'vue'
import DialogCardHeader from '@/components/layout-kit/dialog-card/dialog-card-header.vue'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { slotStub } from '@tests/helpers/slot-stub'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

// ── Helpers ───────────────────────────────────────────────────────────────────

function mountHeader(props = {}, slots = {}, { dismiss = vi.fn(), viewport = 'desktop' } = {}) {
  return mount(DialogCardHeader, {
    props,
    slots,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      provide: {
        [dialogCardViewportKey]: ref(viewport),
        [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss })
      }
    }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('DialogCardHeader', () => {
  // ── title ───────────────────────────────────────────────────────────────────

  test('renders the title text', () => {
    const wrapper = mountHeader({ title: 'My Deck' })
    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe('My Deck')
  })

  test('renders an empty title when none is passed', () => {
    const wrapper = mountHeader()
    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe('')
  })

  // ── start slot fallback ─────────────────────────────────────────────────────

  test('falls back to the close button when no start slot is given', () => {
    const wrapper = mountHeader()
    expect(
      wrapper
        .find('[data-testid="dialog-card-header__start"] [data-testid="dialog-card__close"]')
        .exists()
    ).toBe(true)
  })

  test('a start slot replaces the close button', () => {
    const wrapper = mountHeader({}, { start: slotStub('custom-start', undefined, 'button') })
    expect(wrapper.find('[data-testid="custom-start"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="dialog-card__close"]').exists()).toBe(false)
  })

  test('the fallback close button dismisses the layer', async () => {
    const dismiss = vi.fn()
    const wrapper = mountHeader({}, {}, { dismiss })
    await wrapper.find('[data-testid="dialog-card__close"]').trigger('click')
    expect(dismiss).toHaveBeenCalledTimes(1)
  })

  // ── floating ────────────────────────────────────────────────────────────────

  test('marks itself data-floating when floating', () => {
    const wrapper = mountHeader({ floating: true })
    expect(wrapper.find('[data-testid="dialog-card-header"]').attributes('data-floating')).toBe(
      'true'
    )
  })

  test('carries no data-floating by default', () => {
    const wrapper = mountHeader()
    expect(
      wrapper.find('[data-testid="dialog-card-header"]').attributes('data-floating')
    ).toBeUndefined()
  })

  // ── slots ───────────────────────────────────────────────────────────────────

  test('renders the start slot content', () => {
    const wrapper = mountHeader({}, { start: () => h('button', { 'data-testid': 'start-btn' }) })
    expect(
      wrapper.find('[data-testid="dialog-card-header__start"] [data-testid="start-btn"]').exists()
    ).toBe(true)
  })

  test('renders the end slot content', () => {
    const wrapper = mountHeader({}, { end: slotStub('end-btn', undefined, 'button') })
    expect(
      wrapper.find('[data-testid="dialog-card-header__end"] [data-testid="end-btn"]').exists()
    ).toBe(true)
  })

  test('renders nothing in the end slot when not provided', () => {
    const wrapper = mountHeader()
    expect(wrapper.find('[data-testid="dialog-card-header__end"]').text()).toBe('')
  })

  // ── after slot ────────────────────────────────────────────────

  test('renders the after slot content when provided', () => {
    const wrapper = mountHeader({}, { after: slotStub('after-content') })
    expect(
      wrapper
        .find('[data-testid="dialog-card-header__after"] [data-testid="after-content"]')
        .exists()
    ).toBe(true)
  })

  test('renders no after strip element at all when the slot is not provided', () => {
    const wrapper = mountHeader()
    expect(wrapper.find('[data-testid="dialog-card-header__after"]').exists()).toBe(false)
  })

  test('the after wrapper is relative, so an absolutely-positioned child anchors to it', () => {
    const wrapper = mountHeader({}, { after: slotStub('after-content') })
    expect(wrapper.find('[data-testid="dialog-card-header__after"]').classes()).toContain(
      'relative'
    )
  })

  test('the after wrapper caps and centres its content to --content-grid-max-width', () => {
    const wrapper = mountHeader({}, { after: slotStub('after-content') })
    const classes = wrapper.find('[data-testid="dialog-card-header__after"]').classes()
    expect(classes).toContain('max-w-(--content-grid-max-width)')
    expect(classes).toContain('mx-auto')
  })
})
