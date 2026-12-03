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

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: ['loading', 'fullWidth', 'size'],
  emits: ['press'],
  setup(props, { slots, attrs, emit }) {
    return () =>
      h('button', { ...attrs, type: attrs.type, onClick: () => emit('press') }, slots.default?.())
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { ResetPasswordForm } from '@tests/support/views/welcome/sections/reset-password/form/form'

const defaults = {
  password: '',
  confirmPassword: '',
  errors: {},
  loading: false
}

const options = (props = {}) => ({
  props: { ...defaults, ...props },
  global: {
    stubs: { UiInput: UiInputStub, UiButton: UiButtonStub }
  }
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('ResetPasswordForm (reset-password/form.vue)', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the reset-password container', () => {
    const form = ResetPasswordForm.mount(options())
    expect(form.exists).toBe(true)
  })

  test('renders the password input', () => {
    const form = ResetPasswordForm.mount(options())
    expect(form.password_input.exists()).toBe(true)
  })

  test('renders the confirm-password input', () => {
    const form = ResetPasswordForm.mount(options())
    expect(form.confirm_password_input.exists()).toBe(true)
  })

  // ── field wiring ───────────────────────────────────────────────────────────

  test('typing into the password input advances the password model', async () => {
    const form = ResetPasswordForm.mount(options())
    const input = form.password_input
    await input.setValue('hunter2222')
    expect(form.emitted('update:password')).toEqual([['hunter2222']])
  })

  test('typing into the confirm-password input advances the confirmPassword model', async () => {
    const form = ResetPasswordForm.mount(options())
    const input = form.confirm_password_input
    await input.setValue('hunter2222')
    expect(form.emitted('update:confirmPassword')).toEqual([['hunter2222']])
  })

  // ── submit wiring — regression: submit button lives outside <form>

  describe('submit button lives outside the <form>', () => {
    test('the visible submit button is NOT a descendant of the <form> element', () => {
      const form = ResetPasswordForm.mount(options())
      expect(form.submit_inside_form.exists()).toBe(false)
    })

    test('clicking the visible submit button emits "submit" exactly once', async () => {
      const form = ResetPasswordForm.mount(options())
      await form.submit.trigger('click')
      expect(form.emitted('submit')).toHaveLength(1)
    })

    test('a hidden sr-only submit button inside the form supports Enter-key submission', () => {
      const form = ResetPasswordForm.mount(options())
      const hiddenBtn = form.hidden_submit
      expect(hiddenBtn.exists()).toBe(true)
      expect(hiddenBtn.attributes('aria-hidden')).toBe('true')
    })

    test('submitting the form (Enter key) emits "submit" exactly once', async () => {
      const form = ResetPasswordForm.mount(options())
      await form.form.trigger('submit')
      expect(form.emitted('submit')).toHaveLength(1)
    })
  })

  // ── errors / state ────────────────────────────────────────────────────────

  test('passes errors.password to the password input via error prop', () => {
    const form = ResetPasswordForm.mount(options({ errors: { password: 'Too short' } }))
    const inputs = form.inputs
    expect(inputs[0].props('error')).toBe('Too short')
  })

  test('passes errors.confirm_password to the confirm-password input via error prop', () => {
    const form = ResetPasswordForm.mount(options({ errors: { confirm_password: 'Mismatch' } }))
    const inputs = form.inputs
    expect(inputs[1].props('error')).toBe('Mismatch')
  })

  test('passes the loading prop through to the submit button', () => {
    const form = ResetPasswordForm.mount(options({ loading: true }))
    expect(form.submit_button.props('loading')).toBe(true)
  })
})
