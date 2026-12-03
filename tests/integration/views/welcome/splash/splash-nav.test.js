import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, computed } from 'vue'
import { welcomeHeightKey } from '@/views/welcome/welcome-layout'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

// ── Stubs ──────────────────────────────────────────────────────────────────────

const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  setup(props) {
    return () => h('span', { 'data-testid': 'ui-icon', 'data-src': props.src })
  }
})

const UiTooltipStub = defineComponent({
  name: 'UiTooltip',
  inheritAttrs: false,
  props: ['element', 'position', 'text'],
  setup(_props, { slots, attrs }) {
    return () => h('span', { ...attrs }, slots.default?.())
  }
})

const LoginDialogueStub = defineComponent({
  name: 'LoginDialogue',
  setup: () => slotStub('login-dialogue')
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { SplashNav } from '@tests/support/views/welcome/sections/hero/hero'
import { slotStub } from '@tests/helpers/slot-stub'

const options = ({ height = 'tall' } = {}) => ({
  shallow: true,
  global: {
    provide: {
      [welcomeHeightKey]: computed(() => height)
    },
    stubs: {
      UiIcon: UiIconStub,
      UiTooltip: UiTooltipStub,
      LoginDialogue: LoginDialogueStub
    }
  }
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SplashNav', () => {
  // ── Responsive visibility ─────────────────────────────────────

  test('renders the nav when height is "tall"', () => {
    const nav = SplashNav.mount(options({ height: 'tall' }))
    expect(nav.nav.exists()).toBe(true)
  })

  test('does NOT render the nav when height is "short"', () => {
    const nav = SplashNav.mount(options({ height: 'short' }))
    expect(nav.nav.exists()).toBe(false)
  })

  // ── Structure (when visible) ────────────────────────────────────────────────

  test('renders the brand section', () => {
    const nav = SplashNav.mount(options())
    expect(nav.brand.exists()).toBe(true)
  })

  test('renders the beta pill', () => {
    const nav = SplashNav.mount(options())
    expect(nav.beta.exists()).toBe(true)
  })

  test('the beta pill carries data-palette="pink"', () => {
    const nav = SplashNav.mount(options())
    expect(nav.beta.attributes('data-palette')).toBe('pink')
  })

  // ── Login component ──────────────────────────────────────────

  test('renders the LoginDialogue component in the nav', () => {
    const nav = SplashNav.mount(options())
    // LoginDialogue is a stub — its data-testid from the stub confirms it renders
    expect(nav.login_dialogue.exists()).toBe(true)
  })
})
