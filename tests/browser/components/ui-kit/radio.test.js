import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { mockEmitSfx, mockEmitHoverSfx } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockEmitHoverSfx: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: mockEmitHoverSfx
}))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

import { motionStoreStub } from '@tests/fixtures/motion'
import { Radio } from '@tests/support/components/ui-kit/radio/radio'
import { vSfx } from '@/sfx/directive'

function mountRadio(props = {}) {
  return Radio.mount({ shallow: true, props, global: { directives: { sfx: vSfx } } })
}

describe('UiRadio', () => {
  beforeEach(() => {
    mockEmitSfx.mockReset()
    mockEmitHoverSfx.mockReset()
  })

  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the radio element', () => {
    const wrapper = mountRadio({ checked: false })
    expect(wrapper.root.exists()).toBe(true)
  })

  // ── data-active ────────────────────────────────────────────────────────────

  test('mirrors the active prop onto data-active', () => {
    const wrapper = mountRadio({ checked: false, active: true })
    expect(wrapper.root.attributes('data-active')).toBe('true')
  })

  test('data-active is not set when active is false and not being pressed', () => {
    const wrapper = mountRadio({ checked: false, active: false })
    expect(wrapper.root.attributes('data-active')).toBeUndefined()
  })

  // ── checked state ──────────────────────────────────────────────────────────

  test('renders check icon when checked=true', () => {
    const wrapper = mountRadio({ checked: true })
    const icons = wrapper.icons
    expect(icons.some((c) => c.props('src') === 'check')).toBe(true)
  })

  test('does not render check icon when checked=false', () => {
    const wrapper = mountRadio({ checked: false })
    const icons = wrapper.icons
    expect(icons.some((c) => c.props('src') === 'check')).toBe(false)
  })

  // ── intermediate state ─────────────────────────────────────────────────────

  test('renders subtract (dash) icon when intermediate=true', () => {
    const wrapper = mountRadio({ checked: false, intermediate: true })
    const icons = wrapper.icons
    expect(icons.some((c) => c.props('src') === 'subtract')).toBe(true)
  })

  test('does not render subtract icon when intermediate is not set', () => {
    const wrapper = mountRadio({ checked: false })
    const icons = wrapper.icons
    expect(icons.some((c) => c.props('src') === 'subtract')).toBe(false)
  })

  test('can show both check and subtract icons simultaneously', () => {
    const wrapper = mountRadio({ checked: true, intermediate: true })
    const icons = wrapper.icons
    expect(icons.some((c) => c.props('src') === 'check')).toBe(true)
    expect(icons.some((c) => c.props('src') === 'subtract')).toBe(true)
  })

  // ── click ──────────────────────────────────────────────────────────────────

  test('clicking the radio does not throw', async () => {
    const wrapper = mountRadio({ checked: false })
    await expect(wrapper.root.trigger('click')).resolves.not.toThrow()
  })

  // ── sfx prop ───────────────────────────────────────────────────────────────

  test('plays the "ui.select" press sfx by default', async () => {
    const wrapper = mountRadio({ checked: false })
    await wrapper.root.trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
  })

  test('overrides the press sfx via the sfx prop', async () => {
    const wrapper = mountRadio({ checked: false, sfx: { press: 'ui.press' } })
    await wrapper.root.trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
    expect(mockEmitSfx).not.toHaveBeenCalledWith('ui.select')
  })

  test('forwards hover sfx to the v-sfx directive', () => {
    const wrapper = mountRadio({ checked: false, sfx: { hover: 'ui.focus' } })
    wrapper.root.element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    expect(mockEmitHoverSfx).toHaveBeenCalledWith('ui.focus')
  })

  test('forwards focus sfx to the v-sfx directive', async () => {
    const wrapper = mountRadio({ checked: false, sfx: { focus: 'ui.focus' } })
    await wrapper.root.trigger('focus')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.focus')
  })
})
