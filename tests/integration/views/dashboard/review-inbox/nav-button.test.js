import { describe, test, expect, vi, afterEach, beforeEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { mount, flushPromises } from '@vue/test-utils'
import { userEvent } from 'vite-plus/test/browser'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

// ── Imports ───────────────────────────────────────────────────────────────────

import ReviewInboxNavButton from '@/views/dashboard/review-inbox/nav-button.vue'

// ── Helpers ───────────────────────────────────────────────────────────────────

function mountButton(props) {
  return mount(ReviewInboxNavButton, {
    props,
    attachTo: document.body
  })
}

afterEach(() => {
  // Teleported tooltip content survives past wrapper.unmount() targeting —
  // clear it explicitly so a stale tooltip from a prior test can't leak in.
  document.body.querySelectorAll('[data-testid="ui-tooltip"]').forEach((el) => el.remove())
})

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(mountOverlayLayers)

describe('ReviewInboxNavButton — direction', () => {
  test('renders review-inbox__prev-btn testid for direction=prev', () => {
    const wrapper = mountButton({ direction: 'prev' })
    expect(wrapper.find('[data-testid="review-inbox__prev-btn"]').exists()).toBe(true)
  })

  test('renders review-inbox__next-btn testid for direction=next', () => {
    const wrapper = mountButton({ direction: 'next' })
    expect(wrapper.find('[data-testid="review-inbox__next-btn"]').exists()).toBe(true)
  })
})

describe('ReviewInboxNavButton — disabled renders nothing', () => {
  test('renders no button at all when disabled=true', () => {
    const wrapper = mountButton({ direction: 'next', disabled: true })
    expect(wrapper.find('[data-testid="review-inbox__next-btn"]').exists()).toBe(false)
  })

  test('renders the button when disabled=false', () => {
    const wrapper = mountButton({ direction: 'next', disabled: false })
    expect(wrapper.find('[data-testid="review-inbox__next-btn"]').exists()).toBe(true)
  })
})

describe('ReviewInboxNavButton — press event', () => {
  test('emits press when tapped', async () => {
    const wrapper = mountButton({ direction: 'next' })
    await wrapper.find('[data-testid="review-inbox__next-btn"]').trigger('click')
    expect(wrapper.emitted('press')).toBeTruthy()
    expect(wrapper.emitted('press')).toHaveLength(1)
  })
})

describe('ReviewInboxNavButton — icon-only label surfaces as a tooltip', () => {
  test('surfaces the next-button label as a tooltip on focus', async () => {
    const wrapper = mountButton({ direction: 'next' })
    await userEvent.keyboard('{Tab}')
    wrapper.find('[data-testid="review-inbox__next-btn"]').element.focus()
    await flushPromises()
    const tooltip = document.body.querySelector('[data-testid="ui-tooltip"]')
    expect(tooltip?.textContent).toBe('Next')
  })

  test('surfaces the prev-button label as a tooltip on focus', async () => {
    const wrapper = mountButton({ direction: 'prev' })
    await userEvent.keyboard('{Tab}')
    wrapper.find('[data-testid="review-inbox__prev-btn"]').element.focus()
    await flushPromises()
    const tooltip = document.body.querySelector('[data-testid="ui-tooltip"]')
    expect(tooltip?.textContent).toBe('Previous')
  })
})
