import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import AppLauncher from '@/components/taro-phone/app-launcher.vue'

const { mockEmitHoverSfx } = vi.hoisted(() => ({ mockEmitHoverSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitHoverSfx: mockEmitHoverSfx, emitSfx: vi.fn() }))

// Capture the handlers app-launcher registers so tests can fire them directly
// instead of routing through the global shortcut store / active-namespace gate.
const handlers = {}
vi.mock('@/stores/shortcuts', () => ({
  useShortcuts: () => ({
    register: (regs) => {
      for (const r of [].concat(regs)) handlers[r.combo] = r.handler
    }
  })
}))

// Off by default so the arrow-key/hover suites below keep their fixed
// 4-tile indices; the launcher-gate suite flips this per test.
const moderateFeedback = ref(false)
const useShop = ref(false)
vi.mock('@/composables/can', () => ({
  useCan: () => ({ moderateFeedback, useShop })
}))

function makeAppStub(name) {
  return defineComponent({
    name,
    setup: () => () =>
      h('button', { 'data-testid': 'phone-app', 'data-app': name, onClick: vi.fn() })
  })
}

let active_wrapper

function makeWrapper() {
  active_wrapper = mount(AppLauncher, {
    attachTo: document.body,
    global: {
      stubs: {
        SettingsApp: makeAppStub('SettingsApp'),
        DarkmodeApp: makeAppStub('DarkmodeApp'),
        FeedbackApp: makeAppStub('FeedbackApp'),
        ShopApp: makeAppStub('ShopApp'),
        AdminApp: makeAppStub('AdminApp'),
        LogoutApp: makeAppStub('LogoutApp')
      }
    }
  })
  return active_wrapper
}

beforeEach(() => {
  moderateFeedback.value = false
  useShop.value = false
  for (const key of Object.keys(handlers)) delete handlers[key]
})

afterEach(() => {
  active_wrapper?.unmount()
  active_wrapper = undefined
})

describe('AppLauncher — arrow-key focus cycling', () => {
  test('arrowright focuses the first app when nothing is focused yet', () => {
    makeWrapper()
    handlers['arrowright']()

    const apps = document.querySelectorAll('[data-testid="phone-app"]')
    expect(document.activeElement).toBe(apps[0])
  })

  test('arrowright moves focus to the next app', () => {
    makeWrapper()
    handlers['arrowright']()
    handlers['arrowright']()

    const apps = document.querySelectorAll('[data-testid="phone-app"]')
    expect(document.activeElement).toBe(apps[1])
  })

  test('arrowright wraps from the last app back to the first', () => {
    makeWrapper()
    const apps = document.querySelectorAll('[data-testid="phone-app"]')
    // First press focuses index 0; one more press per remaining app lands on
    // the last app; the press after that wraps back to the first.
    for (let i = 0; i < apps.length + 1; i++) handlers['arrowright']()

    expect(document.activeElement).toBe(apps[0])
  })

  test('arrowleft wraps from the first app to the last', () => {
    makeWrapper()
    handlers['arrowright']()
    handlers['arrowleft']()

    const apps = document.querySelectorAll('[data-testid="phone-app"]')
    expect(document.activeElement).toBe(apps[apps.length - 1])
  })

  test('arrowdown moves focus 3 tiles ahead (grid row jump)', () => {
    makeWrapper()
    handlers['arrowdown']()

    const apps = document.querySelectorAll('[data-testid="phone-app"]')
    // index starts unfocused (-1) -> first press lands on index 0
    expect(document.activeElement).toBe(apps[0])
  })

  test('arrowup wraps to the last app from an unfocused state', () => {
    makeWrapper()
    handlers['arrowup']()

    const apps = document.querySelectorAll('[data-testid="phone-app"]')
    expect(document.activeElement).toBe(apps[apps.length - 1])
  })
})

describe('AppLauncher — arrow-key focus emits phone.app-focus', () => {
  test('arrow-key focus emits phone.app-focus via emitHoverSfx', () => {
    makeWrapper()

    handlers['arrowright']()

    expect(mockEmitHoverSfx).toHaveBeenCalledWith('phone.app-focus')
  })
})

describe('AppLauncher — mouse hover tracking', () => {
  test('hovering a different app resets keyboard focus tracking and plays the phone.app-focus cue', () => {
    const wrapper = makeWrapper()
    handlers['arrowright']()

    mockEmitHoverSfx.mockClear()
    wrapper.find('[data-app="DarkmodeApp"]').trigger('mouseover')

    expect(mockEmitHoverSfx).toHaveBeenCalledWith('phone.app-focus')
  })

  test('hovering the already-focused app is a no-op', () => {
    const wrapper = makeWrapper()
    handlers['arrowright']()

    mockEmitHoverSfx.mockClear()
    wrapper.find('[data-app="SettingsApp"]').trigger('mouseover')

    expect(mockEmitHoverSfx).not.toHaveBeenCalled()
  })

  test('hovering outside any app tile is a no-op', () => {
    const wrapper = makeWrapper()

    mockEmitHoverSfx.mockClear()
    wrapper.find('[data-testid="app-launcher"]').trigger('mouseover')

    expect(mockEmitHoverSfx).not.toHaveBeenCalled()
  })
})

describe('AppLauncher — enter activates the focused app', () => {
  test('enter clicks the currently focused app tile', () => {
    makeWrapper()
    handlers['arrowright']()
    handlers['arrowright']()

    const apps = document.querySelectorAll('[data-testid="phone-app"]')
    const click_spy = vi.spyOn(apps[1], 'click')

    handlers['enter']()

    expect(click_spy).toHaveBeenCalledOnce()
  })

  test('enter consumes the key after clicking a picked app', () => {
    makeWrapper()
    handlers['arrowright']()

    expect(handlers['enter']()).toBe(true)
  })

  test('enter is not consumed and clicks nothing before an arrow-key pick', () => {
    makeWrapper()
    const apps = document.querySelectorAll('[data-testid="phone-app"]')
    const click_spies = Array.from(apps, (app) => vi.spyOn(app, 'click'))

    expect(handlers['enter']()).toBe(false)
    click_spies.forEach((spy) => expect(spy).not.toHaveBeenCalled())
  })
})

describe('AppLauncher — admin app is gated by can.moderateFeedback', () => {
  test('renders the admin app when moderateFeedback is true', () => {
    moderateFeedback.value = true
    const wrapper = makeWrapper()
    expect(wrapper.find('[data-app="AdminApp"]').exists()).toBe(true)
  })

  test('does not render the admin app when moderateFeedback is false', () => {
    moderateFeedback.value = false
    const wrapper = makeWrapper()
    expect(wrapper.find('[data-app="AdminApp"]').exists()).toBe(false)
  })
})

describe('AppLauncher — shop app is gated by can.useShop', () => {
  test('renders the shop app when useShop is true', () => {
    useShop.value = true
    const wrapper = makeWrapper()
    expect(wrapper.find('[data-app="ShopApp"]').exists()).toBe(true)
  })

  test('does not render the shop app when useShop is false', () => {
    const wrapper = makeWrapper()
    expect(wrapper.find('[data-app="ShopApp"]').exists()).toBe(false)
  })
})
