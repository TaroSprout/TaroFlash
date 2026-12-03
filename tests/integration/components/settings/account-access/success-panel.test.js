import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn(), emitStudySfx: vi.fn() }))

import { SuccessPanel } from '@tests/support/views/settings/sections/account-access/success-panel/success-panel'

function makeWrapper(props = {}) {
  return SuccessPanel.mount({
    props: {
      icon: 'send',
      heading: 'Check your inbox',
      message: 'We sent you a confirmation link.',
      close: vi.fn(),
      ...props
    }
  })
}

beforeEach(() => {
  mockEmitSfx.mockClear()
})

describe('SuccessPanel', () => {
  test('plays the notice.success sfx on mount', () => {
    makeWrapper()
    expect(mockEmitSfx).toHaveBeenCalledWith('notice.success')
  })

  test('renders the passed icon, heading, and message props', () => {
    const wrapper = makeWrapper({
      icon: 'check',
      heading: 'All set',
      message: 'Your password was updated.'
    })

    expect(wrapper.icon.attributes('alt')).toBe('check')
    expect(wrapper.text()).toContain('All set')
    expect(wrapper.text()).toContain('Your password was updated.')
  })

  test('calls the close prop when the close button is pressed', async () => {
    const close = vi.fn()
    const wrapper = makeWrapper({ close })

    await wrapper.close.trigger('click')

    expect(close).toHaveBeenCalledOnce()
  })
})
