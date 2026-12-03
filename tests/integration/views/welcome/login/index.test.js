import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key) => key })
}))

// ── Stubs ──────────────────────────────────────────────────────────────────────

// Capture the panel slot to assert LoginDialog is rendered inside it.
let capturedPanelSlot = null

const UiDropdownButtonStub = defineComponent({
  name: 'UiDropdownButton',
  inheritAttrs: false,
  props: ['size', 'position', 'openOnTrigger', 'hideTrigger', 'iconLeft', 'variant', 'shadow'],
  setup(_props, { slots, attrs }) {
    capturedPanelSlot = slots.panel ?? null
    return () =>
      h('div', { ...attrs }, [
        slots.default?.(),
        slots.panel ? h('div', { 'data-testid': 'dropdown-panel' }, slots.panel()) : null
      ])
  }
})

const LoginDialogStub = defineComponent({
  name: 'LoginDialog',
  setup: () => slotStub('login-dialog-stub')
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { Login } from '@tests/support/views/welcome/sections/login/login'
import { slotStub } from '@tests/helpers/slot-stub'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

const options = {
  shallow: true,
  global: {
    stubs: {
      UiDropdownButton: UiDropdownButtonStub,
      LoginDialog: LoginDialogStub
    }
  }
}

beforeEach(() => {
  capturedPanelSlot = null
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('LoginTrigger (login/index.vue)', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the dropdown trigger with data-testid="login__trigger"', () => {
    const login = Login.mount(options)
    expect(login.trigger.exists()).toBe(true)
  })

  test('provides a #panel slot to UiDropdownButton', () => {
    Login.mount(options)
    expect(capturedPanelSlot).not.toBeNull()
    expect(typeof capturedPanelSlot).toBe('function')
  })

  test('renders LoginDialog inside the #panel slot', () => {
    const login = Login.mount(options)
    expect(SlotProbe.in(login, 'login-dialog-stub').exists).toBe(true)
  })
})
