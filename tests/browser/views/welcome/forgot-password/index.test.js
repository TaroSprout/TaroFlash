import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { nextTick, reactive, ref } from 'vue'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// Vue Test Utils stubs the built-in <transition> by default (no lifecycle
// hooks fire). Wait through the real JS-hook cycle — 2x rAF even with
// `:css="false"` — so onLeave/onEnter run for real against the gsap mock.
async function flushTransition() {
  await nextTick()
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  await flushPromises()
}

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn(), emitStudySfx: vi.fn() }))

// onComplete resolves on a microtask, not synchronously — a real GSAP tween
// never completes within the same call stack as the leave hook, and calling
// done() synchronously during a real (unstubbed) unmount transition crashes
// Vue's internal removal bookkeeping (`afterLeave` reads a detached parentNode).
vi.mock('gsap', () => ({
  gsap: {
    fromTo: vi.fn((_el, _from, opts) => {
      Promise.resolve().then(() => opts?.onComplete?.())
    }),
    to: vi.fn((_el, opts) => {
      Promise.resolve().then(() => opts?.onComplete?.())
    }),
    set: vi.fn()
  }
}))

// Individual refs the tests mutate via `.value`, wrapped in reactive() on the
// way out — mirrors the real composable, which wraps a plain object of refs
// so nested ref access auto-unwraps in the template (`auth.success`, not
// `auth.success.value`). Without reactive(), `v-if="!auth.success"` always
// reads a truthy Ref object and the success pane renders unconditionally.
const mockForgotPasswordRefs = {
  email: ref(''),
  errors: ref({}),
  loading: ref(false),
  all_filled: ref(false),
  submitError: ref(''),
  success: ref(false),
  submit: vi.fn()
}
const mockForgotPasswordActions = reactive(mockForgotPasswordRefs)
vi.mock('@/composables/auth/use-forgot-password-actions', () => ({
  useForgotPasswordActions: () => mockForgotPasswordActions
}))

import { ForgotPasswordModal } from '@tests/support/views/welcome/sections/forgot-password/forgot-password'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { makeOverlayContext } from '@tests/fixtures/overlay'

const options = (close = vi.fn()) => ({
  global: {
    provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ close }) }
  }
})

beforeEach(() => {
  mockEmitSfx.mockClear()
  mockForgotPasswordRefs.email.value = ''
  mockForgotPasswordRefs.errors.value = {}
  mockForgotPasswordRefs.loading.value = false
  mockForgotPasswordRefs.all_filled.value = false
  mockForgotPasswordRefs.submitError.value = ''
  mockForgotPasswordRefs.success.value = false
  mockForgotPasswordRefs.submit.mockReset()
})

describe('ForgotPasswordModal (forgot-password/index.vue)', () => {
  // ── structure ─────────────────────────────────────────────────────────────

  test('renders the dialog card', () => {
    const modal = ForgotPasswordModal.mount(options())
    expect(modal.exists).toBe(true)
  })

  test('renders the form when not yet successful', () => {
    const modal = ForgotPasswordModal.mount(options())
    expect(modal.form.exists).toBe(true)
  })

  test('renders the success panel once success is true', async () => {
    mockForgotPasswordRefs.success.value = true
    const modal = ForgotPasswordModal.mount(options())
    await flushTransition()
    expect(modal.success.success.exists()).toBe(true)
  })

  // ── sfx lifecycle ─────────────────────────────────────────────────────────

  test('plays dialog.open-chime (wooden_chime_ring) on mount', () => {
    ForgotPasswordModal.mount(options())
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.open-chime')
  })

  test('plays pop_up_close on unmount', () => {
    const modal = ForgotPasswordModal.mount(options())
    mockEmitSfx.mockClear()
    modal.unmount()
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.close')
  })

  // ── submit wiring ─────────────────────────────────────────────────────────

  test('calls auth.submit when the form emits submit', async () => {
    const modal = ForgotPasswordModal.mount(options())
    await modal.form.submit.trigger('click')
    expect(mockForgotPasswordRefs.submit).toHaveBeenCalledOnce()
  })

  // ── close wiring ──────────────────────────────────────────────────────────

  test('the success panel close button calls the close prop', async () => {
    mockForgotPasswordRefs.success.value = true
    const close = vi.fn()
    const modal = ForgotPasswordModal.mount(options(close))
    await flushTransition()

    await modal.success.close.trigger('click')

    expect(close).toHaveBeenCalledOnce()
  })
})
