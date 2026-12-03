import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, computed } from 'vue'
import { welcomeWidthKey, welcomeHeightKey } from '@/views/welcome/welcome-layout'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const { mockOpenLogin, mockEmitSfx } = vi.hoisted(() => ({
  mockOpenLogin: vi.fn(),
  mockEmitSfx: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

vi.mock('@/views/welcome/login/login-modal', () => ({
  useLoginModal: () => ({ open: mockOpenLogin })
}))

// ── Stubs ──────────────────────────────────────────────────────────────────────

// UiButton stub — exposes iconLeft as a data-icon attribute so tests can
// query by which icon the button uses, without relying on prop() which is
// unreliable across browser-mode and jsdom with shallow stubs.
const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: ['size', 'iconLeft', 'sfx'],
  emits: ['press'],
  setup(props, { slots, attrs, emit }) {
    return () =>
      h(
        'button',
        { ...attrs, 'data-icon': props.iconLeft ?? '', onClick: () => emit('press') },
        slots.default?.()
      )
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { SplashActions } from '@tests/support/views/welcome/sections/hero/hero'

const options = ({
  width = 'desktop',
  height = 'tall',
  signup = vi.fn(),
  seeMore = vi.fn()
} = {}) => ({
  shallow: true,
  props: { signup, seeMore },
  global: {
    provide: {
      [welcomeWidthKey]: computed(() => width),
      [welcomeHeightKey]: computed(() => height)
    },
    stubs: { UiButton: UiButtonStub }
  }
})

// ── Setup ──────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockOpenLogin.mockReset()
  mockEmitSfx.mockReset()
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SplashActions', () => {
  // ── container ────────────────────────────────────────────────────────────────

  test('renders the actions container', () => {
    const actions = SplashActions.mount(options())
    expect(actions.actions.exists()).toBe(true)
  })

  // ── see-more button visibility ─────────────────────────────────

  describe('see-more button', () => {
    test('renders when width="desktop" regardless of height', () => {
      const actions = SplashActions.mount(options({ width: 'desktop', height: 'short' }))
      expect(actions.button_with_icon('arrow-down').exists()).toBe(true)
    })

    test('renders when height="tall" regardless of width', () => {
      const actions = SplashActions.mount(options({ width: 'tablet', height: 'tall' }))
      expect(actions.button_with_icon('arrow-down').exists()).toBe(true)
    })

    test('does NOT render when width="tablet" AND height="short"', () => {
      const actions = SplashActions.mount(options({ width: 'tablet', height: 'short' }))
      expect(actions.button_with_icon('arrow-down').exists()).toBe(false)
    })

    test('calls seeMore() when pressed', async () => {
      const seeMore = vi.fn()
      const actions = SplashActions.mount(options({ seeMore, width: 'desktop' }))
      await actions.button_with_icon('arrow-down').trigger('click')
      expect(seeMore).toHaveBeenCalled()
    })
  })

  // ── login button visibility ───────────────────────────────────

  describe('login button (welcome-hero__login)', () => {
    test('renders when height="short" and width="tablet"', () => {
      const actions = SplashActions.mount(options({ height: 'short', width: 'tablet' }))
      expect(actions.login_button.exists()).toBe(true)
    })

    test('does NOT render when height="tall"', () => {
      const actions = SplashActions.mount(options({ height: 'tall', width: 'tablet' }))
      expect(actions.login_button.exists()).toBe(false)
    })

    test('calls openLogin() when pressed', async () => {
      const actions = SplashActions.mount(options({ height: 'short', width: 'tablet' }))
      await actions.login_button.trigger('click')
      expect(mockOpenLogin).toHaveBeenCalled()
    })
  })

  // ── signup button label ──────────────────────────────────────

  describe('signup button label', () => {
    test('uses long copy when width="desktop"', () => {
      const actions = SplashActions.mount(options({ width: 'desktop' }))
      // Real locale: 'welcome-view.signup-button' → "Make An Account"
      // Short: 'welcome-view.signup-button-short' → "Sign Up"
      const text = actions.button_with_icon('account-circle-add').text()
      expect(text).toBe('Make An Account')
    })

    test('uses short copy when width="tablet"', () => {
      const actions = SplashActions.mount(options({ width: 'tablet' }))
      // Real locale: 'welcome-view.signup-button-short' → "Sign Up"
      const text = actions.button_with_icon('account-circle-add').text()
      expect(text).toBe('Sign Up')
    })

    test('calls signup() when pressed', async () => {
      const signup = vi.fn()
      const actions = SplashActions.mount(options({ signup }))
      await actions.button_with_icon('account-circle-add').trigger('click')
      expect(signup).toHaveBeenCalled()
    })
  })
})
