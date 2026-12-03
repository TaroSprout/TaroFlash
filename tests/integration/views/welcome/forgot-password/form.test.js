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
  props: ['loading', 'disabled', 'clickWhenDisabled', 'fullWidth', 'size'],
  emits: ['press'],
  setup(props, { slots, attrs, emit }) {
    return () =>
      h('button', { ...attrs, type: attrs.type, onClick: () => emit('press') }, slots.default?.())
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { ForgotPasswordForm } from '@tests/support/views/welcome/sections/forgot-password/form/form'

const defaults = {
  email: '',
  errors: {},
  loading: false,
  allFilled: false,
  submitError: ''
}

const options = (props = {}) => ({
  props: { ...defaults, ...props },
  global: {
    stubs: { UiInput: UiInputStub, UiButton: UiButtonStub }
  }
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('ForgotPasswordForm (forgot-password/form.vue)', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the forgot-password container', () => {
    const form = ForgotPasswordForm.mount(options())
    expect(form.exists).toBe(true)
  })

  test('renders the email input', () => {
    const form = ForgotPasswordForm.mount(options())
    expect(form.email_input.exists()).toBe(true)
  })

  // ── submit wiring — regression: submit button lives outside <form>

  describe('submit button lives outside the <form>', () => {
    test('the visible submit button is NOT a descendant of the <form> element', () => {
      const form = ForgotPasswordForm.mount(options())
      expect(form.submit_inside_form.exists()).toBe(false)
    })

    test('clicking the visible submit button emits "submit" exactly once', async () => {
      const form = ForgotPasswordForm.mount(options())
      await form.submit.trigger('click')
      expect(form.emitted('submit')).toHaveLength(1)
    })

    test('a hidden sr-only submit button inside the form supports Enter-key submission', () => {
      const form = ForgotPasswordForm.mount(options())
      const hiddenBtn = form.hidden_submit
      expect(hiddenBtn.exists()).toBe(true)
      expect(hiddenBtn.attributes('aria-hidden')).toBe('true')
    })

    test('submitting the form (Enter key) emits "submit" exactly once', async () => {
      const form = ForgotPasswordForm.mount(options())
      await form.form.trigger('submit')
      expect(form.emitted('submit')).toHaveLength(1)
    })
  })

  // ── errors / state ────────────────────────────────────────────────────────

  test('passes errors.email to the email input via error prop', () => {
    const form = ForgotPasswordForm.mount(options({ errors: { email: 'Required' } }))
    expect(form.input.props('error')).toBe('Required')
  })

  test('shows the submitError message when present', () => {
    const form = ForgotPasswordForm.mount(options({ submitError: 'Something went wrong' }))
    expect(form.error.text()).toBe('Something went wrong')
  })

  test('hides the error paragraph when submitError is empty', () => {
    const form = ForgotPasswordForm.mount(options())
    expect(form.error.exists()).toBe(false)
  })

  test('passes the loading prop through to the submit button', () => {
    const form = ForgotPasswordForm.mount(options({ loading: true }))
    expect(form.submit_button.props('loading')).toBe(true)
  })
})
