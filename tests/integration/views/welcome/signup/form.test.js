import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))

// ── Stubs ──────────────────────────────────────────────────────────────────────

// UiInput stub — renders a real <input> so v-model and events work.
const UiInputStub = defineComponent({
  name: 'UiInput',
  inheritAttrs: false,
  props: [
    'placeholder',
    'error',
    'size',
    'type',
    'name',
    'autocomplete',
    'modelValue',
    'maxLength'
  ],
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    return () =>
      h('input', {
        ...attrs,
        type: props.type ?? 'text',
        placeholder: props.placeholder,
        maxlength: props.maxLength,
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
  props: ['size', 'fancyHover', 'iconLeft'],
  emits: ['press'],
  setup(props, { slots, emit }) {
    return () =>
      h(
        'button',
        { 'data-testid': 'ui-button-stub', onClick: () => emit('press') },
        slots.default?.()
      )
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { SignupForm } from '@tests/support/views/welcome/sections/signup/form/form'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'
import { slotStub } from '@tests/helpers/slot-stub'

const options = ({ errors = {} } = {}) => ({
  props: {
    errors,
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  },
  global: {
    stubs: {
      UiInput: UiInputStub,
      UiDivider: UiDividerStub,
      UiButton: UiButtonStub
    }
  }
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SignupForm (signup/form.vue)', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the sign-up form wrapper', () => {
    const form = SignupForm.mount(options())
    expect(form.form_wrapper.exists()).toBe(true)
  })

  test('renders the social auth section', () => {
    const form = SignupForm.mount(options())
    expect(form.social_auth.exists).toBe(true)
  })

  test('renders the email-auth form element', () => {
    const form = SignupForm.mount(options())
    expect(form.email_auth.exists).toBe(true)
    expect(form.email_auth_form.exists()).toBe(true)
  })

  // ── submit event ───────────────────────────────────────────────────────────

  test('emits submit when the <form> is submitted', async () => {
    const form = SignupForm.mount(options())
    await form.email_auth_form.trigger('submit')
    expect(form.emitted('submit')).toHaveLength(1)
  })

  test('hidden submit button inside the form allows Enter-key submission', () => {
    const form = SignupForm.mount(options())
    const hiddenBtn = form.hidden_submit
    expect(hiddenBtn.exists()).toBe(true)
    expect(hiddenBtn.attributes('aria-hidden')).toBe('true')
  })

  // ── OAuth button ───────────────────────────────────────────────────────────

  test('pressing the Google button emits "oauth" with "google"', async () => {
    const form = SignupForm.mount(options())
    const googleBtn = SlotProbe.in(form.social_auth, 'ui-button-stub').root
    await googleBtn.trigger('click')
    expect(form.emitted('oauth')).toEqual([['google']])
  })

  // ── field inputs ───────────────────────────────────────────────────────────

  test('renders four input fields inside the email-auth form', () => {
    const form = SignupForm.mount(options())
    expect(form.email_auth.inputs.length).toBe(4)
  })

  test('username input carries MEMBER_DISPLAY_NAME_MAX_LENGTH as maxlength', () => {
    const form = SignupForm.mount(options())
    const inputs = form.email_auth.inputs
    expect(inputs[0].attributes('maxlength')).toBe('12')
  })

  test('passes errors.username to the username input via error prop', () => {
    const form = SignupForm.mount(options({ errors: { username: 'Required' } }))
    const inputs = form.inputs
    expect(inputs[0].props('error')).toBe('Required')
  })

  test('passes errors.email to the email input via error prop', () => {
    const form = SignupForm.mount(options({ errors: { email: 'Invalid email' } }))
    const inputs = form.inputs
    expect(inputs[1].props('error')).toBe('Invalid email')
  })

  test('passes errors.password to the password input via error prop', () => {
    const form = SignupForm.mount(options({ errors: { password: 'Too short' } }))
    const inputs = form.inputs
    expect(inputs[2].props('error')).toBe('Too short')
  })

  test('passes errors.confirm_password to the confirm-password input via error prop', () => {
    const form = SignupForm.mount(options({ errors: { confirm_password: 'Mismatch' } }))
    const inputs = form.inputs
    expect(inputs[3].props('error')).toBe('Mismatch')
  })

  // ── model bindings ─────────────────────────────────────────────────────────

  test('typing into the username input emits update:username', async () => {
    const form = SignupForm.mount(options())
    const inputs = form.email_auth.inputs
    await inputs[0].setValue('Nina')
    expect(form.emitted('update:username')).toEqual([['Nina']])
  })

  test('typing into the email input emits update:email', async () => {
    const form = SignupForm.mount(options())
    const inputs = form.email_auth.inputs
    await inputs[1].setValue('nina@example.com')
    expect(form.emitted('update:email')).toEqual([['nina@example.com']])
  })

  test('typing into the password input emits update:password', async () => {
    const form = SignupForm.mount(options())
    const inputs = form.email_auth.inputs
    await inputs[2].setValue('hunter22')
    expect(form.emitted('update:password')).toEqual([['hunter22']])
  })

  test('typing into the confirm-password input emits update:confirmPassword', async () => {
    const form = SignupForm.mount(options())
    const inputs = form.email_auth.inputs
    await inputs[3].setValue('hunter22')
    expect(form.emitted('update:confirmPassword')).toEqual([['hunter22']])
  })
})
