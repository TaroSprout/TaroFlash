import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))

// ── Stubs ──────────────────────────────────────────────────────────────────────

const UiInputStub = defineComponent({
  name: 'UiInput',
  inheritAttrs: false,
  props: ['placeholder', 'error', 'size', 'type', 'name', 'autocomplete', 'modelValue'],
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    return () =>
      h('input', {
        ...attrs,
        type: props.type ?? 'text',
        placeholder: props.placeholder,
        value: props.modelValue ?? '',
        onInput: (e) => emit('update:modelValue', e.target.value)
      })
  }
})

const UiDividerStub = defineComponent({
  name: 'UiDivider',
  setup: () => slotStub('divider-stub', undefined, 'hr')
})

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: ['size', 'iconLeft', 'loading', 'disabled', 'clickWhenDisabled'],
  emits: ['press'],
  setup(props, { slots, attrs, emit }) {
    return () =>
      h('button', { ...attrs, type: attrs.type, onClick: () => emit('press') }, slots.default?.())
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { LoginDialog } from '@tests/support/views/sections/login-dialog/login-dialog'
import { slotStub } from '@tests/helpers/slot-stub'

const defaults = {
  email: '',
  password: '',
  errors: {},
  loading: false,
  allFilled: false,
  submitError: ''
}

const options = (props = {}) => ({
  props: { ...defaults, ...props },
  global: {
    stubs: { UiInput: UiInputStub, UiDivider: UiDividerStub, UiButton: UiButtonStub }
  }
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('LoginForm (login/form.vue)', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the login dialog container', () => {
    const form = LoginDialog.mount(options())
    expect(form.exists).toBe(true)
  })

  test('renders the email input', () => {
    const form = LoginDialog.mount(options())
    expect(form.email_field.exists()).toBe(true)
  })

  test('renders the password input', () => {
    const form = LoginDialog.mount(options())
    expect(form.password_field.exists()).toBe(true)
  })

  test('renders the submit button', () => {
    const form = LoginDialog.mount(options())
    expect(form.submit.exists()).toBe(true)
  })

  // ── submit event ───────────────────────────────────────────────────────────

  test('emits submit when the form is submitted', async () => {
    const form = LoginDialog.mount(options())
    await form.form.trigger('submit')
    expect(form.emitted('submit')).toHaveLength(1)
  })

  test('emits submit when the submit button is pressed', async () => {
    const form = LoginDialog.mount(options())
    await form.submit.trigger('click')
    expect(form.emitted('submit')).toHaveLength(1)
  })

  // ── field wiring ───────────────────────────────────────────────────────────

  test('typing into the email input advances the email model', async () => {
    const form = LoginDialog.mount(options())
    const input = form.email
    await input.setValue('user@example.com')
    expect(form.emitted('update:email')).toEqual([['user@example.com']])
  })

  test('typing into the password input advances the password model', async () => {
    const form = LoginDialog.mount(options())
    const input = form.password
    await input.setValue('hunter22')
    expect(form.emitted('update:password')).toEqual([['hunter22']])
  })

  // ── OAuth ──────────────────────────────────────────────────────────────────

  test('pressing the Google button emits "oauth" with "google"', async () => {
    const form = LoginDialog.mount(options())
    await form.google.trigger('click')
    expect(form.emitted('oauth')).toEqual([['google']])
  })

  // ── forgot-password button — regression: type="button" ────────

  describe('forgot-password button', () => {
    test('has type="button" so it never triggers native form submission', () => {
      const form = LoginDialog.mount(options())
      const button = form.forgot_password
      expect(button.attributes('type')).toBe('button')
    })

    test('emits "forgot-password" exactly once on click', async () => {
      const form = LoginDialog.mount(options())
      await form.forgot_password.trigger('click')
      expect(form.emitted('forgot-password')).toHaveLength(1)
    })

    test('does NOT emit "submit" when the forgot-password button is clicked', async () => {
      const form = LoginDialog.mount(options())
      await form.forgot_password.trigger('click')
      expect(form.emitted('submit')).toBeUndefined()
    })
  })

  // ── errors / loading / disabled state ───────────────────────────────────────

  test('passes errors.email to the email input via error prop', () => {
    const form = LoginDialog.mount(options({ errors: { email: 'Invalid email' } }))
    const inputs = form.inputs
    expect(inputs[0].props('error')).toBe('Invalid email')
  })

  test('passes errors.password to the password input via error prop', () => {
    const form = LoginDialog.mount(options({ errors: { password: 'Required' } }))
    const inputs = form.inputs
    expect(inputs[1].props('error')).toBe('Required')
  })

  test('shows the submitError message when present', () => {
    const form = LoginDialog.mount(options({ submitError: 'Invalid credentials' }))
    expect(form.error.text()).toBe('Invalid credentials')
  })

  test('hides the error paragraph when submitError is empty', () => {
    const form = LoginDialog.mount(options())
    expect(form.error.exists()).toBe(false)
  })

  test('passes the loading prop through to the submit button', () => {
    const form = LoginDialog.mount(options({ loading: true }))
    const submit = form.submit_button
    expect(submit.props('loading')).toBe(true)
  })
})
