import { describe, test, expect, vi } from 'vite-plus/test'

// GSAP pulled in transitively via Card
vi.mock('gsap', () => ({ gsap: { fromTo: vi.fn(), to: vi.fn() } }))

const mockEmitHoverSfx = vi.fn()
vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: (...args) => mockEmitHoverSfx(...args)
}))

import { ReviewInboxItem } from '@tests/support/views/dashboard/sections/review-inbox/item/item.js'
import { vSfx } from '@/sfx/directive'

function mount(deck, props = {}) {
  return ReviewInboxItem.mount({
    shallow: true,
    props: { deck, ...props },
    global: { directives: { sfx: vSfx } }
  })
}

describe('ReviewInboxItem', () => {
  test('renders the root element with testid', () => {
    const wrapper = mount({ id: 1, cover_config: undefined, due_count: 3 })
    expect(wrapper.root.exists()).toBe(true)
  })

  test('renders a Card component with side=cover and the deck cover_config', () => {
    const cover_config = { theme: 'blue-500', pattern: 'stars' }
    const wrapper = mount({ id: 1, cover_config, due_count: 3 })
    const card = wrapper.card
    expect(card.props('side')).toBe('cover')
    expect(card.props('cover_config')).toEqual(cover_config)
  })

  test('shows the due_count badge', () => {
    const wrapper = mount({ id: 1, due_count: 7 })
    expect(wrapper.due_badge.text()).toBe('7')
  })

  test('the due-count badge carries data-palette="danger"', () => {
    const wrapper = mount({ id: 1, due_count: 7 })
    expect(wrapper.due_badge.attributes('data-palette')).toBe('danger')
  })

  test('plays the type hover sfx on hover', () => {
    const wrapper = mount({ id: 1, due_count: 3 })
    wrapper.root.element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    expect(mockEmitHoverSfx).toHaveBeenCalledWith('ui.hover')
  })

  describe('disabled prop', () => {
    test('defaults to not disabled', () => {
      const wrapper = mount({ id: 1, due_count: 3 })
      expect(wrapper.props('disabled')).toBe(false)
    })

    test('reflects a disabled=true prop', () => {
      const wrapper = mount({ id: 1, due_count: 3 }, { disabled: true })
      expect(wrapper.props('disabled')).toBe(true)
    })
  })
})
