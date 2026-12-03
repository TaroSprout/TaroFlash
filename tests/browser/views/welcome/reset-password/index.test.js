import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { createGsapTimelineMock, motionStoreStub } from '@tests/fixtures/motion'

// Vue Test Utils stubs the built-in <transition> by default (no lifecycle
// hooks fire). Wait through the real JS-hook cycle — 2x rAF even with
// `:css="false"` — so onLeave/onEnter run for real against the gsap mock.
async function flushTransition() {
  await nextTick()
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  await flushPromises()
}

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx, mockPush } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockPush: vi.fn()
}))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn(), emitStudySfx: vi.fn() }))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockPush })
}))

// onComplete resolves on a microtask, not synchronously — a real GSAP tween
// never completes within the same call stack as the leave hook, and calling
// done() synchronously during a real (unstubbed) unmount transition crashes
// Vue's internal removal bookkeeping (`afterLeave` reads a detached parentNode).
vi.mock('gsap', () => {
  const m = createGsapTimelineMock()
  return {
    gsap: {
      fromTo: vi.fn((_el, _from, opts) => {
        Promise.resolve().then(() => opts?.onComplete?.())
      }),
      to: vi.fn((_el, opts) => {
        Promise.resolve().then(() => opts?.onComplete?.())
      }),
      set: vi.fn(),
      timeline: m.timeline,
      isTweening: m.isTweening
    }
  }
})

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// The real composable returns a plain object of refs (no reactive() wrapper)
// and the component destructures it, so each ref auto-unwraps as a top-level
// setup binding in the template — a plain object of refs mirrors that shape.
const mockResetPasswordRefs = {
  password: ref(''),
  confirm_password: ref(''),
  loading: ref(false),
  errors: ref({}),
  success: ref(false),
  submit: vi.fn()
}
vi.mock('@/composables/auth/use-reset-password-actions', () => ({
  useResetPasswordActions: () => mockResetPasswordRefs
}))

import { ResetPasswordModal } from '@tests/support/views/welcome/sections/reset-password/reset-password'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { makeOverlayContext } from '@tests/fixtures/overlay'

const options = (close = vi.fn()) => ({
  global: {
    provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ close }) }
  }
})

beforeEach(() => {
  // Only fake setTimeout/clearTimeout — the success-page transition relies on
  // real requestAnimationFrame (flushTransition), which a full fake-timer
  // install would also stub and hang forever.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  mockEmitSfx.mockClear()
  mockPush.mockReset()
  mockResetPasswordRefs.password.value = ''
  mockResetPasswordRefs.confirm_password.value = ''
  mockResetPasswordRefs.loading.value = false
  mockResetPasswordRefs.errors.value = {}
  mockResetPasswordRefs.success.value = false
  mockResetPasswordRefs.submit.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('ResetPasswordModal (reset-password/index.vue)', () => {
  // ── structure ─────────────────────────────────────────────────────────────

  test('renders the dialog card', () => {
    const modal = ResetPasswordModal.mount(options())
    expect(modal.exists).toBe(true)
  })

  test('renders the form when not yet successful', () => {
    const modal = ResetPasswordModal.mount(options())
    expect(modal.form.exists).toBe(true)
  })

  test('typing into the password/confirm-password fields advances the composable refs', async () => {
    const modal = ResetPasswordModal.mount(options())
    await modal.form.password_field.setValue('hunter2222')
    await modal.form.confirm_password_field.setValue('hunter2222')

    expect(mockResetPasswordRefs.password.value).toBe('hunter2222')
    expect(mockResetPasswordRefs.confirm_password.value).toBe('hunter2222')
  })

  // ── sfx lifecycle ─────────────────────────────────────────────────────────

  test('plays dialog.open-chime (wooden_chime_ring) on mount', () => {
    ResetPasswordModal.mount(options())
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.open-chime')
  })

  test('plays pop_up_close on unmount', () => {
    const modal = ResetPasswordModal.mount(options())
    mockEmitSfx.mockClear()
    modal.unmount()
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.close')
  })

  // ── onSubmit — failure/invalid keeps the modal open ─────────────────────────

  test('does not emit success sfx or navigate when submit does not resolve "success"', async () => {
    mockResetPasswordRefs.submit.mockResolvedValueOnce('invalid')
    const modal = ResetPasswordModal.mount(options())

    await modal.form.submit.trigger('click')
    await flushPromises()

    expect(mockEmitSfx).not.toHaveBeenCalledWith('notice.success')
    expect(mockPush).not.toHaveBeenCalled()
  })

  // ── onSubmit — success ordering ────────────────────────────────

  describe('onSubmit — success ordering', () => {
    test('emits the success sfx immediately on a successful submit', async () => {
      mockResetPasswordRefs.submit.mockResolvedValueOnce('success')
      const modal = ResetPasswordModal.mount(options())

      await modal.form.submit.trigger('click')
      await flushPromises()

      expect(mockEmitSfx).toHaveBeenCalledWith('notice.success')
    })

    test('does NOT call close or route before the ~1400ms wait elapses', async () => {
      mockResetPasswordRefs.submit.mockResolvedValueOnce('success')
      const close = vi.fn()
      const modal = ResetPasswordModal.mount(options(close))

      await modal.form.submit.trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(1399)

      expect(close).not.toHaveBeenCalled()
      expect(mockPush).not.toHaveBeenCalled()
    })

    test('calls close and routes to authenticated only after the ~1400ms wait elapses', async () => {
      mockResetPasswordRefs.submit.mockResolvedValueOnce('success')
      const close = vi.fn()
      const modal = ResetPasswordModal.mount(options(close))

      await modal.form.submit.trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(1400)

      expect(close).toHaveBeenCalledOnce()
      expect(mockPush).toHaveBeenCalledWith({ name: 'authenticated' })
    })

    test('calls close before routing (ordering)', async () => {
      mockResetPasswordRefs.submit.mockResolvedValueOnce('success')
      const calls = []
      const close = vi.fn(() => calls.push('close'))
      mockPush.mockImplementation(() => calls.push('push'))
      const modal = ResetPasswordModal.mount(options(close))

      await modal.form.submit.trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(1400)

      expect(calls).toEqual(['close', 'push'])
    })

    test('the success page is shown during the wait window (before close/route)', async () => {
      mockResetPasswordRefs.submit.mockImplementationOnce(async () => {
        mockResetPasswordRefs.success.value = true
        return 'success'
      })
      const modal = ResetPasswordModal.mount(options())

      await modal.form.submit.trigger('click')
      await flushPromises()
      await flushTransition()

      expect(modal.success.success.exists()).toBe(true)
      expect(modal.form.exists).toBe(false)

      await vi.advanceTimersByTimeAsync(1400)
    })
  })

  // ── success view shape ─────────────────────────────────────────

  describe('success view shape', () => {
    test('hides the dialog-card header (show_header=false) once success is true', async () => {
      mockResetPasswordRefs.success.value = true
      const modal = ResetPasswordModal.mount(options())
      await flushTransition()

      expect(modal.header.exists).toBe(false)
    })

    test('shows the dialog-card header while not yet successful', () => {
      const modal = ResetPasswordModal.mount(options())
      expect(modal.header.exists).toBe(true)
    })

    test('renders the party-popper icon on the success page', async () => {
      mockResetPasswordRefs.success.value = true
      const modal = ResetPasswordModal.mount(options())
      await flushTransition()

      const icon = modal.success.icon.root
      expect(icon.attributes('alt')).toBe('party-popper')
    })

    test('renders the success heading and message', async () => {
      mockResetPasswordRefs.success.value = true
      const modal = ResetPasswordModal.mount(options())
      await flushTransition()

      expect(modal.success.heading.exists()).toBe(true)
      expect(modal.success.message.exists()).toBe(true)
    })
  })
})
