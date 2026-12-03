import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick } from 'vue'
import { settleFrames } from '@tests/helpers/settle'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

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

// Pinia auto-unwraps computed refs on the store instance, so the mock exposes
// a plain boolean getter (not a raw ref) to match how the real store reads.
const sessionState = { hasPassword: false }
const mockSession = {
  get hasPassword() {
    return sessionState.hasPassword
  }
}
vi.mock('@/stores/session', async (importOriginal) => ({
  ...(await importOriginal()),
  useSessionStore: () => mockSession
}))

import { AccountAccessContent } from '@tests/support/views/settings/sections/account-access/account-access-content/account-access-content'

// ── Stubs ─────────────────────────────────────────────────────────────────────

const stub_buttons = { navigate_email: null, go_pending: null, go_success: null }

async function press(name) {
  stub_buttons[name].click()
  await nextTick()
}

const MenuStub = defineComponent({
  name: 'AccountAccessMenu',
  emits: ['navigate'],
  setup(_props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'account-access-menu-stub' }, [
        h(
          'button',
          {
            'data-testid': 'navigate-to-email',
            ref: (el) => (stub_buttons.navigate_email = el),
            onClick: () => emit('navigate', 'email')
          },
          'go to email'
        ),
        h(
          'button',
          { 'data-testid': 'navigate-to-password', onClick: () => emit('navigate', 'password') },
          'go to password'
        )
      ])
  }
})

const EmailSectionStub = defineComponent({
  name: 'EmailSection',
  emits: ['pending'],
  setup(_props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'email-section-stub' }, [
        h(
          'button',
          {
            'data-testid': 'email-section-stub__go-pending',
            ref: (el) => (stub_buttons.go_pending = el),
            onClick: () => emit('pending')
          },
          'go pending'
        )
      ])
  }
})

const PasswordSectionStub = defineComponent({
  name: 'PasswordSection',
  emits: ['success'],
  setup(_props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'password-section-stub' }, [
        h(
          'button',
          {
            'data-testid': 'password-section-stub__go-success',
            ref: (el) => (stub_buttons.go_success = el),
            onClick: () => emit('success')
          },
          'go success'
        )
      ])
  }
})

function mountContent(page = 'menu', props = {}) {
  return AccountAccessContent.mount({
    props: { page, ...props },
    global: {
      stubs: {
        AccountAccessMenu: MenuStub,
        EmailSection: EmailSectionStub,
        PasswordSection: PasswordSectionStub
      }
    }
  })
}

beforeEach(() => {
  sessionState.hasPassword = false
})

describe('AccountAccessContent — title computed', () => {
  test('title is the menu heading when page is "menu"', () => {
    const wrapper = mountContent('menu')
    expect(wrapper.wrapper.vm.title).toBe('Login Details')
  })

  test('title is the email heading when page is "email"', () => {
    const wrapper = mountContent('email')
    expect(wrapper.wrapper.vm.title).toBe('Update Email')
  })

  test('title is the email heading when page is "email-success"', () => {
    const wrapper = mountContent('email-success')
    expect(wrapper.wrapper.vm.title).toBe('Update Email')
  })

  test('title is the password "set" heading when page is "password" and the member has no password identity', () => {
    sessionState.hasPassword = false
    const wrapper = mountContent('password')
    expect(wrapper.wrapper.vm.title).toBe('Set a password')
  })

  test('title is the password "change" heading when page is "password" and the member already has a password identity', () => {
    sessionState.hasPassword = true
    const wrapper = mountContent('password')
    expect(wrapper.wrapper.vm.title).toBe('Change password')
  })

  test('title is the password heading when page is "password-success"', () => {
    sessionState.hasPassword = true
    const wrapper = mountContent('password-success')
    expect(wrapper.wrapper.vm.title).toBe('Change password')
  })
})

describe('AccountAccessContent — no local max-width/gap constraint', () => {
  test('the root carries no max-w class — width is sourced from an ancestor (dialog-card size, or the standalone tab layout)', () => {
    const wrapper = mountContent('menu')
    const root = wrapper.root
    expect(root.classes().some((c) => c.startsWith('max-w'))).toBe(false)
  })

  test('the root carries no gap-* class — the container only ever has one active child at a time via the pager', () => {
    const wrapper = mountContent('menu')
    const root = wrapper.root
    expect(root.classes().some((c) => c.startsWith('gap-'))).toBe(false)
  })
})

describe('AccountAccessContent — page routing (5 pages)', () => {
  test('renders the menu by default', () => {
    const wrapper = mountContent('menu')
    expect(wrapper.menu.exists()).toBe(true)
  })

  test('renders the email section when page is "email"', () => {
    const wrapper = mountContent('email')
    expect(wrapper.email_section.exists()).toBe(true)
  })

  test('renders the email-success success panel when page is "email-success"', () => {
    const wrapper = mountContent('email-success')
    expect(wrapper.email_pending.exists()).toBe(true)
  })

  test('renders the password section when page is "password"', () => {
    const wrapper = mountContent('password')
    expect(wrapper.password_section.exists()).toBe(true)
  })

  test('renders the password-success success panel when page is "password-success"', () => {
    const wrapper = mountContent('password-success')
    expect(wrapper.password_success.exists()).toBe(true)
  })

  test('emits update:page with the navigated page when the menu navigates', async () => {
    const wrapper = mountContent('menu')
    await press('navigate_email')
    expect(wrapper.emitted('update:page')).toEqual([['email']])
  })

  test('email-section navigates to "email-success" when it emits pending', async () => {
    const wrapper = mountContent('email')
    await press('go_pending')
    expect(wrapper.emitted('update:page')).toEqual([['email-success']])
  })

  test('password-section navigates to "password-success" when it emits success', async () => {
    const wrapper = mountContent('password')
    await press('go_success')
    expect(wrapper.emitted('update:page')).toEqual([['password-success']])
  })

  test('switching pages runs the leave/enter transition hooks (gsap-mocked)', async () => {
    const wrapper = mountContent('menu')
    await wrapper.setProps({ page: 'email' })
    await nextTick()
    await settleFrames()
    expect(wrapper.email_section.exists()).toBe(true)
  })
})

describe('AccountAccessContent — onSuccessClose dual behavior', () => {
  describe('email-success page', () => {
    test('resets page back to "menu" when no close prop is passed', async () => {
      const wrapper = mountContent('email-success')
      await wrapper.email_pending_panel.close.trigger('click')
      expect(wrapper.emitted('update:page')).toEqual([['menu']])
    })

    test('calls the close prop instead of resetting the page when one is passed', async () => {
      const close = vi.fn()
      const wrapper = mountContent('email-success', { close })
      await wrapper.email_pending_panel.close.trigger('click')
      expect(close).toHaveBeenCalledOnce()
      expect(wrapper.emitted('update:page')).toBeUndefined()
    })
  })

  describe('password-success page', () => {
    test('resets page back to "menu" when no close prop is passed', async () => {
      const wrapper = mountContent('password-success')
      await wrapper.password_success_panel.close.trigger('click')
      expect(wrapper.emitted('update:page')).toEqual([['menu']])
    })

    test('calls the close prop instead of resetting the page when one is passed', async () => {
      const close = vi.fn()
      const wrapper = mountContent('password-success', { close })
      await wrapper.password_success_panel.close.trigger('click')
      expect(close).toHaveBeenCalledOnce()
      expect(wrapper.emitted('update:page')).toBeUndefined()
    })
  })
})
