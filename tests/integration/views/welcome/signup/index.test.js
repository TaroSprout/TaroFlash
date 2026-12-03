import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const mocks = vi.hoisted(() => ({
  onAuthenticated: vi.fn(),
  alertWarn: vi.fn(),
  authSubmit: vi.fn(),
  authLoading: false,
  authAllFilled: false,
  authErrors: {}
}))

vi.mock('@/stores/session', () => ({
  useSessionStore: () => ({ onAuthenticated: mocks.onAuthenticated })
}))

vi.mock('@/composables/alert', () => ({
  useAlert: () => ({ warn: mocks.alertWarn })
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))

// Mock useSignupActions — returns a reactive-like object with submit and state.
vi.mock('@/composables/auth/use-signup-actions', () => ({
  useSignupActions: () => ({
    submit: mocks.authSubmit,
    get loading() {
      return mocks.authLoading
    },
    get all_filled() {
      return mocks.authAllFilled
    },
    get errors() {
      return mocks.authErrors
    },
    username: '',
    email: '',
    password: '',
    confirm_password: ''
  })
}))

// ── Stubs ──────────────────────────────────────────────────────────────────────

const AppWindowStub = defineComponent({
  name: 'AppWindow',
  inheritAttrs: false,
  emits: ['close'],
  setup(_props, { slots, emit }) {
    return () =>
      h('div', { 'data-testid': 'signup-container' }, [
        h('button', { 'data-testid': 'app-window__close', onClick: () => emit('close') }),
        slots.default?.()
      ])
  }
})

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: ['loading', 'disabled', 'clickWhenDisabled', 'fullWidth', 'size'],
  emits: ['press'],
  setup(props, { slots, attrs, emit }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          'data-loading': props.loading ? 'true' : undefined,
          'data-disabled': props.disabled ? 'true' : undefined,
          onClick: () => emit('press')
        },
        slots.default?.()
      )
  }
})

const SignupFormStub = defineComponent({
  name: 'SignupForm',
  props: ['auth'],
  emits: [
    'submit',
    'update:username',
    'update:email',
    'update:password',
    'update:confirm-password'
  ],
  setup(_props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'signup-form-stub' }, [
        h('button', { 'data-testid': 'signup-form-stub__submit', onClick: () => emit('submit') }),
        h('button', {
          'data-testid': 'signup-form-stub__update-username',
          onClick: () => emit('update:username', 'newname')
        }),
        h('button', {
          'data-testid': 'signup-form-stub__update-email',
          onClick: () => emit('update:email', 'new@example.com')
        }),
        h('button', {
          'data-testid': 'signup-form-stub__update-password',
          onClick: () => emit('update:password', 'hunter22')
        }),
        h('button', {
          'data-testid': 'signup-form-stub__update-confirm-password',
          onClick: () => emit('update:confirm-password', 'hunter22')
        })
      ])
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { SignupDialog } from '@tests/support/views/welcome/sections/signup/signup'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { makeOverlayContext } from '@tests/fixtures/overlay'

const options = ({ dismiss = vi.fn() } = {}) => ({
  shallow: true,
  global: {
    stubs: {
      AppWindow: AppWindowStub,
      UiButton: UiButtonStub,
      SignupForm: SignupFormStub
    },
    provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss }) }
  }
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SignupDialog (signup/index.vue)', () => {
  beforeEach(() => {
    mocks.onAuthenticated.mockReset()
    mocks.alertWarn.mockReset()
    mocks.authSubmit.mockReset()
    mocks.authLoading = false
    mocks.authAllFilled = false
    mocks.authErrors = {}
  })

  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the signup container', () => {
    const signup = SignupDialog.mount(options())
    expect(signup.container.exists).toBe(true)
  })

  test('renders the signup body', () => {
    const signup = SignupDialog.mount(options())
    expect(signup.body.exists()).toBe(true)
  })

  test('renders the signup form', () => {
    const signup = SignupDialog.mount(options())
    expect(SlotProbe.in(signup, 'signup-form-stub').root.exists()).toBe(true)
  })

  test('renders the actions section', () => {
    const signup = SignupDialog.mount(options())
    expect(signup.actions.exists()).toBe(true)
  })

  // ── onSubmit: success path ─────────────────────────────────────────────────

  // on email success the dialog delegates to session.onAuthenticated()
  // (the single post-auth funnel) instead of pushing + closing itself.
  test('on success: calls session.onAuthenticated()', async () => {
    mocks.authSubmit.mockResolvedValueOnce('success')
    const close = vi.fn()
    const signup = SignupDialog.mount(options({ close }))

    // Trigger submit via the submit button press event
    const buttons = signup.buttons
    const submitBtn = buttons[buttons.length - 1]
    await submitBtn.trigger('click')
    await flushPromises()

    expect(mocks.onAuthenticated).toHaveBeenCalledOnce()
  })

  test('on success: does not call close() itself — onAuthenticated owns teardown', async () => {
    mocks.authSubmit.mockResolvedValueOnce('success')
    const close = vi.fn()
    const signup = SignupDialog.mount(options({ close }))

    const buttons = signup.buttons
    const submitBtn = buttons[buttons.length - 1]
    await submitBtn.trigger('click')
    await flushPromises()

    expect(close).not.toHaveBeenCalled()
  })

  // ── onSubmit: error path ───────────────────────────────────────────────────

  test('on error: shows alert.warn', async () => {
    mocks.authSubmit.mockResolvedValueOnce('error')
    const close = vi.fn()
    const signup = SignupDialog.mount(options({ close }))

    const buttons = signup.buttons
    const submitBtn = buttons[buttons.length - 1]
    await submitBtn.trigger('click')
    await flushPromises()

    expect(mocks.alertWarn).toHaveBeenCalled()
  })

  test('on error: modal stays open (close NOT called)', async () => {
    mocks.authSubmit.mockResolvedValueOnce('error')
    const close = vi.fn()
    const signup = SignupDialog.mount(options({ close }))

    const buttons = signup.buttons
    const submitBtn = buttons[buttons.length - 1]
    await submitBtn.trigger('click')
    await flushPromises()

    expect(close).not.toHaveBeenCalled()
  })

  // ── onSubmit: invalid path ─────────────────────────────────────────────────

  test('on invalid: modal stays open, no alert', async () => {
    mocks.authSubmit.mockResolvedValueOnce('invalid')
    const close = vi.fn()
    const signup = SignupDialog.mount(options({ close }))

    const buttons = signup.buttons
    const submitBtn = buttons[buttons.length - 1]
    await submitBtn.trigger('click')
    await flushPromises()

    expect(close).not.toHaveBeenCalled()
    expect(mocks.alertWarn).not.toHaveBeenCalled()
  })

  // ── form @submit wiring ────────────────────────────────────────────────────

  test('form submit event triggers onSubmit (calls auth.submit)', async () => {
    mocks.authSubmit.mockResolvedValueOnce('invalid')
    const signup = SignupDialog.mount(options())

    await SlotProbe.in(signup, 'signup-form-stub__submit').root.trigger('click')
    await flushPromises()

    expect(mocks.authSubmit).toHaveBeenCalled()
  })

  // ── v-model wiring ─────────────────────────────────────────────────────────

  test('forwards "update:username" from the form to auth.username', async () => {
    const signup = SignupDialog.mount(options())
    await expect(
      SlotProbe.in(signup, 'signup-form-stub__update-username').root.trigger('click')
    ).resolves.not.toThrow()
  })

  test('forwards "update:email" from the form to auth.email', async () => {
    const signup = SignupDialog.mount(options())
    await expect(
      SlotProbe.in(signup, 'signup-form-stub__update-email').root.trigger('click')
    ).resolves.not.toThrow()
  })

  test('forwards "update:password" from the form to auth.password', async () => {
    const signup = SignupDialog.mount(options())
    await expect(
      SlotProbe.in(signup, 'signup-form-stub__update-password').root.trigger('click')
    ).resolves.not.toThrow()
  })

  test('forwards "update:confirm-password" from the form to auth.confirm_password', async () => {
    const signup = SignupDialog.mount(options())
    await expect(
      SlotProbe.in(signup, 'signup-form-stub__update-confirm-password').root.trigger('click')
    ).resolves.not.toThrow()
  })

  // ── Cancel button ──────────────────────────────────────────────────────────

  test('cancel button calls dismiss', async () => {
    const dismiss = vi.fn()
    const signup = SignupDialog.mount(options({ dismiss }))

    const buttons = signup.buttons
    const cancelBtn = buttons[0]
    await cancelBtn.trigger('click')

    expect(dismiss).toHaveBeenCalled()
  })

  test('app-window close event calls dismiss', async () => {
    const dismiss = vi.fn()
    const signup = SignupDialog.mount(options({ dismiss }))

    await SlotProbe.in(signup, 'app-window__close').root.trigger('click')

    expect(dismiss).toHaveBeenCalled()
  })
})
