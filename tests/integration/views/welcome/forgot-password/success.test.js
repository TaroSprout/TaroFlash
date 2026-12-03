import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn(), emitStudySfx: vi.fn() }))

import { ForgotPasswordSuccess } from '@tests/support/views/welcome/sections/forgot-password/success/success'

// ── Setup ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockEmitSfx.mockClear()
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ForgotPasswordSuccess (forgot-password/success.vue)', () => {
  test('renders the success container', () => {
    const success = ForgotPasswordSuccess.mount({ props: { close: vi.fn() } })
    expect(success.success.exists()).toBe(true)
  })

  test('plays success_1 sfx on mount', () => {
    ForgotPasswordSuccess.mount({ props: { close: vi.fn() } })
    expect(mockEmitSfx).toHaveBeenCalledWith('notice.success')
  })

  test('calls the close prop when the close button is pressed', async () => {
    const close = vi.fn()
    const success = ForgotPasswordSuccess.mount({ props: { close } })
    await success.close.trigger('click')
    expect(close).toHaveBeenCalledOnce()
  })
})
