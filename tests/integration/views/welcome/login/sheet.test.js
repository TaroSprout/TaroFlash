import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent } from 'vue'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key) => key })
}))

const LoginDialogStub = defineComponent({
  name: 'LoginDialog',
  props: ['close'],
  setup: () => slotStub('login-dialog-stub')
})

import { LoginSheet } from '@tests/support/views/welcome/sections/login/sheet/sheet'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { makeOverlayContext } from '@tests/fixtures/overlay'
import { slotStub } from '@tests/helpers/slot-stub'

const options = (context) => ({
  shallow: true,
  global: {
    stubs: { LoginDialog: LoginDialogStub, AppWindow: false, OverlaySurface: false },
    provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext(context) }
  }
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('LoginSheet (welcome/login/sheet.vue)', () => {
  test('renders the login-dialog inside the app-window body', () => {
    const sheet = LoginSheet.mount(options({ close: vi.fn(), dismiss: vi.fn() }))
    expect(sheet.body.exists()).toBe(true)
    expect(sheet.body_login_dialog.exists()).toBe(true)
  })

  test('forwards close to login-dialog', () => {
    const close = vi.fn()
    const sheet = LoginSheet.mount(options({ close, dismiss: vi.fn() }))
    expect(sheet.login_dialog.props('close')).toBe(close)
  })

  test('app-window close event calls dismiss', async () => {
    const dismiss = vi.fn()
    const sheet = LoginSheet.mount(options({ close: vi.fn(), dismiss }))
    await sheet.app_window.vm.$emit('close')
    expect(dismiss).toHaveBeenCalled()
  })
})
