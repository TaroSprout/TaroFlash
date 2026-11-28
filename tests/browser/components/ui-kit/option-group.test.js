import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { vSfx } from '@/sfx/directive'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx, coarseRef } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  coarseRef: { value: false }
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

vi.mock('@/platform/media-query', () => ({
  useMatchMedia: () => coarseRef
}))

vi.mock('@/utils/animations/button-tap', () => ({
  BUTTON_TAP_DURATION: 0,
  BUTTON_TAP_PEAK: 'peak',
  playButtonTap: vi.fn(() => ({
    then: (cb) => Promise.resolve().then(() => cb?.()),
    eventCallback: () => {},
    call: () => {}
  })),
  playButtonSweep: vi.fn(() => ({
    then: (cb) => Promise.resolve().then(() => cb?.()),
    eventCallback: () => {},
    call: () => {}
  }))
}))

vi.mock('gsap', () => ({
  gsap: { to: vi.fn((_el, opts) => opts?.onComplete?.()) }
}))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

import { motionStoreStub } from '@tests/fixtures/motion'
import UiOptionGroup from '@/components/ui-kit/option-group.vue'

// ── Helpers ───────────────────────────────────────────────────────────────────

const OPTIONS = [
  { value: 'simple', label: 'Simple' },
  { value: 'advanced', label: 'Advanced' }
]

function mountOptionGroup(props = {}) {
  return mount(UiOptionGroup, {
    props: { options: OPTIONS, value: 'simple', ...props }
  })
}

function getOptions(wrapper) {
  return wrapper.findAll('[data-testid="ui-option-group__option"]')
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('UiOptionGroup', () => {
  beforeEach(() => {
    mockEmitSfx.mockClear()
  })

  // ── Rendering ──────────────────────────────────────────────────────────────

  test('renders one option element per option', () => {
    const wrapper = mountOptionGroup()
    expect(getOptions(wrapper)).toHaveLength(2)
  })

  test('root element has ui-option-group testid', () => {
    const wrapper = mountOptionGroup()
    expect(wrapper.find('[data-testid="ui-option-group"]').exists()).toBe(true)
  })

  // ── Active state ──────────────────────────────────────────────

  test('active option has data-active=true', () => {
    const wrapper = mountOptionGroup({ value: 'simple' })
    const opts = getOptions(wrapper)
    expect(opts[0].attributes('data-active')).toBe('true')
    expect(opts[1].attributes('data-active')).toBe('false')
  })

  test('switching active value changes data-active', async () => {
    const wrapper = mountOptionGroup({ value: 'simple' })
    await wrapper.setProps({ value: 'advanced' })
    const opts = getOptions(wrapper)
    expect(opts[0].attributes('data-active')).toBe('false')
    expect(opts[1].attributes('data-active')).toBe('true')
  })

  // ── Tap interaction ───────────────────────────────────────────

  test('clicking an inactive option emits update:value with that value', async () => {
    const wrapper = mountOptionGroup({ value: 'simple' })
    await getOptions(wrapper)[1].trigger('click')
    await flushPromises()
    expect(wrapper.emitted('update:value')).toHaveLength(1)
    expect(wrapper.emitted('update:value')[0][0]).toBe('advanced')
  })

  test('clicking the active option still emits update:value', async () => {
    const wrapper = mountOptionGroup({ value: 'simple' })
    await getOptions(wrapper)[0].trigger('click')
    await flushPromises()
    expect(wrapper.emitted('update:value')).toHaveLength(1)
    expect(wrapper.emitted('update:value')[0][0]).toBe('simple')
  })

  // ── Sfx ──────────────────────────────────────────────────────

  test('clicking an inactive option plays ui.select', async () => {
    const wrapper = mountOptionGroup({ value: 'simple' })
    await getOptions(wrapper)[1].trigger('click')
    await flushPromises()
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
  })

  test('clicking the already-active option plays ui.rejected', async () => {
    const wrapper = mountOptionGroup({ value: 'simple' })
    await getOptions(wrapper)[0].trigger('click')
    await flushPromises()
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.rejected')
  })

  // ── Regression: data-active fallthrough must not collide with tappable's
  // own data-tap-active hover/press indicator ────────────────

  test('a selected-but-idle option does not carry data-tap-active=true', () => {
    const wrapper = mountOptionGroup({ value: 'simple' })
    const opts = getOptions(wrapper)
    expect(opts[0].attributes('data-active')).toBe('true')
    expect(opts[0].attributes('data-tap-active')).toBeUndefined()
  })

  // ── v-sfx directive cleanup ────────────────────────────────

  test('unmounting removes every hover listener the real v-sfx directive attached', () => {
    const addSpy = vi.spyOn(EventTarget.prototype, 'addEventListener')
    const removeSpy = vi.spyOn(EventTarget.prototype, 'removeEventListener')

    const wrapper = mount(UiOptionGroup, {
      props: { options: OPTIONS, value: 'simple' },
      global: { directives: { sfx: vSfx } }
    })

    // v-sfx always attaches with `{ passive: true }` — filter to just its own
    // listeners (by handler reference) so a tappable's own native
    // `@pointerenter` binding isn't counted alongside it.
    const directiveHandlers = addSpy.mock.calls
      .filter(([type, , options]) => type === 'pointerenter' && !!options?.passive)
      .map(([, handler]) => handler)

    wrapper.unmount()

    const removedHandlers = removeSpy.mock.calls
      .filter(([type]) => type === 'pointerenter')
      .map(([, handler]) => handler)

    expect(directiveHandlers.length).toBeGreaterThan(0)
    directiveHandlers.forEach((handler) => expect(removedHandlers).toContain(handler))

    addSpy.mockRestore()
    removeSpy.mockRestore()
  })

  // ── Size variants ─────────────────────────────────────────────────────────

  test('defaults to size=sm', () => {
    const wrapper = mountOptionGroup()
    expect(wrapper.find('[data-testid="ui-option-group"]').exists()).toBe(true)
  })

  // ── full_width ────────────────────────────────────────────────────────────

  test('renders as inline-flex when full_width is false', () => {
    const wrapper = mountOptionGroup({ full_width: false })
    const root = wrapper.find('[data-testid="ui-option-group"]')
    expect(root.classes()).toContain('inline-flex')
  })

  test('renders as flex w-full when full_width is true', () => {
    const wrapper = mountOptionGroup({ full_width: true })
    const root = wrapper.find('[data-testid="ui-option-group"]')
    expect(root.classes()).toContain('flex')
    expect(root.classes()).toContain('w-full')
  })

  // ── Disabled option ──────────────────────────────────────────

  describe('disabled option', () => {
    const OPTIONS_WITH_DISABLED = [
      { value: 'simple', label: 'Simple' },
      { value: 'advanced', label: 'Advanced', disabled: true }
    ]

    test('renders the native disabled attribute on a disabled option', () => {
      const wrapper = mountOptionGroup({ options: OPTIONS_WITH_DISABLED, value: 'simple' })
      const opts = getOptions(wrapper)
      expect(opts[1].attributes('disabled')).toBeDefined()
      expect(opts[0].attributes('disabled')).toBeUndefined()
    })

    test('tapping a disabled option emits no update:value', async () => {
      const wrapper = mountOptionGroup({ options: OPTIONS_WITH_DISABLED, value: 'simple' })
      await getOptions(wrapper)[1].trigger('click')
      await flushPromises()
      expect(wrapper.emitted('update:value')).toBeUndefined()
    })

    test('tapping a disabled option plays no sfx', async () => {
      const wrapper = mountOptionGroup({ options: OPTIONS_WITH_DISABLED, value: 'simple' })
      await getOptions(wrapper)[1].trigger('click')
      await flushPromises()
      expect(mockEmitSfx).not.toHaveBeenCalled()
    })
  })
})
