import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { defineComponent, h } from 'vue'
import { mountWithPinia } from '@tests/helpers/mount-with-pinia'
import { computedStyleOf } from '@tests/helpers/computed-style'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  emitSfx: vi.fn(),
  modalOpen: vi.fn(),
  captureReturnDestination: vi.fn(),
  routeQuery: {}
}))

vi.mock('@/router', () => ({
  default: { push: mocks.push }
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mocks.push }),
  useRoute: () => ({ query: mocks.routeQuery }),
  RouterLink: { template: '<a><slot /></a>' },
  RouterView: { template: '<div />' }
}))

vi.mock('@/composables/auth/return-destination', () => ({
  captureReturnDestination: mocks.captureReturnDestination,
  consumeReturnDestination: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mocks.emitSfx,
  emitHoverSfx: vi.fn()
}))

vi.mock('@/overlay/open', () => ({
  useOverlay: () => ({ open: mocks.modalOpen })
}))

// `useSessionStore()` calls `useI18n()` internally, which requires an active
// component instance the first time the store's setup() runs. `primeSessionStore`
// forces that first run — by actually calling `useSessionStore` — inside a real
// (throwaway) mount, so a later direct `useSessionStore(pinia)` call — needed to
// configure action mocks before the real mount below — just returns the
// already-instantiated, cached store instead of re-running setup() cold.
function primeSessionStore(pinia, useSessionStore) {
  shallowMount(
    defineComponent({
      setup: () => {
        useSessionStore()
        return () => null
      }
    }),
    { global: { plugins: [pinia] } }
  )
}

// ── Stubs ──────────────────────────────────────────────────────────────────────

const SplashStub = defineComponent({
  name: 'Splash',
  props: ['signup', 'seeMore'],
  setup(props) {
    return () =>
      h('div', { 'data-testid': 'splash' }, [
        h(
          'button',
          {
            'data-testid': 'splash__signup',
            onClick: () => props.signup()
          },
          'Sign Up'
        ),
        h(
          'button',
          {
            'data-testid': 'splash__see-more',
            onClick: () => props.seeMore()
          },
          'See More'
        )
      ])
  }
})

const SectionFeaturesStub = defineComponent({
  name: 'SectionFeatures',
  props: ['seeRoadmap'],
  setup(props) {
    return () =>
      h('div', { 'data-testid': 'section-features' }, [
        h(
          'button',
          {
            'data-testid': 'section-features__roadmap-trigger',
            onClick: () => props.seeRoadmap?.()
          },
          'See Roadmap'
        )
      ])
  }
})

const SectionPricingStub = defineComponent({
  name: 'SectionPricing',
  props: ['signup'],
  setup(props) {
    return () =>
      h('div', { 'data-testid': 'section-pricing' }, [
        h(
          'button',
          {
            'data-testid': 'section-pricing__signup',
            onClick: () => props.signup(true)
          },
          'Buy'
        )
      ])
  }
})

const SectionRoadmapStub = defineComponent({
  name: 'SectionRoadmap',
  setup() {
    return () => h('div', { 'data-testid': 'section-roadmap' })
  }
})

const WelcomeFooterStub = defineComponent({
  name: 'WelcomeFooter',
  setup() {
    return () => h('div', { 'data-testid': 'welcome-footer' })
  }
})

const LayoutFrameStub = defineComponent({
  name: 'LayoutFrame',
  setup(_props, { slots }) {
    return () => h('div', { 'data-testid': 'layout-frame-stub' }, slots.default?.())
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import WelcomeIndex from '@/views/welcome/index.vue'

// ── Mount helper ───────────────────────────────────────────────────────────────

function mountWelcome({ modalResponse = Promise.resolve(undefined) } = {}) {
  mocks.modalOpen.mockReturnValue({ result: modalResponse })

  return mountWithPinia(WelcomeIndex, {
    initialState: {},
    stubs: {
      Splash: SplashStub,
      SectionFeatures: SectionFeaturesStub,
      SectionPricing: SectionPricingStub,
      SectionRoadmap: SectionRoadmapStub,
      WelcomeFooter: WelcomeFooterStub,
      LayoutFrame: LayoutFrameStub,
      frame: LayoutFrameStub,
      SignupDialog: true
    }
  })
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('WelcomeIndex', () => {
  beforeEach(() => {
    mocks.push.mockReset()
    mocks.emitSfx.mockReset()
    mocks.modalOpen.mockReset()
    mocks.captureReturnDestination.mockReset()
    mocks.routeQuery = {}
  })

  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the Splash component', () => {
    const wrapper = mountWelcome()
    expect(wrapper.find('[data-testid="splash"]').exists()).toBe(true)
  })

  test('renders the SectionFeatures component', () => {
    const wrapper = mountWelcome()
    expect(wrapper.find('[data-testid="section-features"]').exists()).toBe(true)
  })

  test('renders the SectionPricing component', () => {
    const wrapper = mountWelcome()
    expect(wrapper.find('[data-testid="section-pricing"]').exists()).toBe(true)
  })

  test('renders the WelcomeFooter component', () => {
    const wrapper = mountWelcome()
    expect(wrapper.find('[data-testid="welcome-footer"]').exists()).toBe(true)
  })

  test('wraps the sections in a content column inside the layout frame', () => {
    const wrapper = mountWelcome()
    const content = wrapper.find('[data-testid="welcome"]').find('[data-testid="welcome__content"]')

    expect(content.attributes('data-column')).toBe('content')
    expect(content.find('[data-testid="splash"]').exists()).toBe(true)
    expect(content.find('[data-testid="welcome-footer"]').exists()).toBe(true)
  })

  // ── openSignup sfx ────────────────────────────────────────────

  test('clicking signup opens the overlay with the open/close sfx roles', async () => {
    const wrapper = mountWelcome()
    await wrapper.find('[data-testid="splash__signup"]').trigger('click')
    expect(mocks.modalOpen).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ open_sfx: 'dialog.open', close_sfx: 'dialog.close' })
    )
  })

  test('clicking signup opens the overlay', async () => {
    const wrapper = mountWelcome()
    await wrapper.find('[data-testid="splash__signup"]').trigger('click')
    expect(mocks.modalOpen).toHaveBeenCalled()
  })

  // ── scrollToContent / See More ────────────────────────────────

  test('clicking See More calls scrollIntoView on the features section', async () => {
    const wrapper = mountWelcome()

    // Mock scrollIntoView on the features component's $el
    const featuresEl = wrapper.find('[data-testid="section-features"]').element
    const scrollIntoViewSpy = vi.fn()
    featuresEl.scrollIntoView = scrollIntoViewSpy

    await wrapper.find('[data-testid="splash__see-more"]').trigger('click')
    expect(scrollIntoViewSpy).toHaveBeenCalledWith({ behavior: 'smooth' })
  })

  // ── scrollToRoadmap wiring ────────────────────────────────────

  test('passes scrollToRoadmap as seeRoadmap to SectionFeatures', async () => {
    const wrapper = mountWelcome()

    // The roadmap section's scrollIntoView should be called when the
    // seeRoadmap callback received by SectionFeatures is invoked.
    const roadmapEl = wrapper.find('[data-testid="section-roadmap"]').element
    const scrollIntoViewSpy = vi.fn()
    roadmapEl.scrollIntoView = scrollIntoViewSpy

    await wrapper.find('[data-testid="section-features__roadmap-trigger"]').trigger('click')
    expect(scrollIntoViewSpy).toHaveBeenCalledWith({ behavior: 'smooth' })
  })

  test('scrollToRoadmap does not call scrollIntoView on the features section', async () => {
    const wrapper = mountWelcome()

    const featuresEl = wrapper.find('[data-testid="section-features"]').element
    const featuresSpy = vi.fn()
    featuresEl.scrollIntoView = featuresSpy

    const roadmapEl = wrapper.find('[data-testid="section-roadmap"]').element
    roadmapEl.scrollIntoView = vi.fn()

    await wrapper.find('[data-testid="section-features__roadmap-trigger"]').trigger('click')
    expect(featuresSpy).not.toHaveBeenCalled()
  })

  // ── onMounted — checkPasswordRecovery ─────────────────────────
  //
  // The checkpoint already routes a signed-in visitor away before this view
  // ever mounts, so onMounted here no longer self-redirects — it only handles
  // the recovery-modal branch and stashing `?next=`.

  describe('checkPasswordRecovery', () => {
    test('opens the reset-password modal and does NOT capture a return destination when it resolves true', async () => {
      const { useSessionStore } = await import('@/stores/session')
      const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: true })
      primeSessionStore(pinia, useSessionStore)
      mocks.modalOpen.mockReturnValue({ result: Promise.resolve(undefined) })
      mocks.routeQuery = { next: '/deck/123' }

      const session = useSessionStore(pinia)
      session.checkPasswordRecovery.mockResolvedValue(true)

      shallowMount(WelcomeIndex, {
        global: {
          plugins: [pinia],
          stubs: {
            Splash: SplashStub,
            SectionFeatures: SectionFeaturesStub,
            SectionPricing: SectionPricingStub,
            SectionRoadmap: SectionRoadmapStub,
            WelcomeFooter: WelcomeFooterStub,
            SignupDialog: true
          }
        }
      })

      await flushPromises()

      expect(mocks.modalOpen).toHaveBeenCalled()
      expect(mocks.captureReturnDestination).not.toHaveBeenCalled()
    })

    test('captures the ?next= route query as the return destination when recovery resolves false', async () => {
      const { useSessionStore } = await import('@/stores/session')
      const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: true })
      primeSessionStore(pinia, useSessionStore)
      mocks.modalOpen.mockReturnValue({ result: Promise.resolve(undefined) })
      mocks.routeQuery = { next: '/deck/123' }

      const session = useSessionStore(pinia)
      session.checkPasswordRecovery.mockResolvedValue(false)

      shallowMount(WelcomeIndex, {
        global: {
          plugins: [pinia],
          stubs: {
            Splash: SplashStub,
            SectionFeatures: SectionFeaturesStub,
            SectionPricing: SectionPricingStub,
            SectionRoadmap: SectionRoadmapStub,
            WelcomeFooter: WelcomeFooterStub,
            SignupDialog: true
          }
        }
      })

      await flushPromises()

      expect(mocks.captureReturnDestination).toHaveBeenCalledWith('/deck/123')
    })
  })
})

describe('WelcomeIndex bleed edge', () => {
  let host
  let wrapper

  function mountUnderLane(dock_lane) {
    mocks.modalOpen.mockReturnValue({ result: Promise.resolve(undefined) })
    host = document.createElement('div')
    host.setAttribute('data-dock-lane', dock_lane)
    host.style.cssText = '--content-end: 150px; --content-start: 20px; --dock-lane-width: 107px'
    document.body.appendChild(host)

    wrapper = shallowMount(WelcomeIndex, {
      attachTo: host,
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
        stubs: {
          Splash: SplashStub,
          SectionFeatures: SectionFeaturesStub,
          SectionPricing: SectionPricingStub,
          SectionRoadmap: SectionRoadmapStub,
          WelcomeFooter: WelcomeFooterStub,
          LayoutFrame: LayoutFrameStub,
          SignupDialog: true
        }
      }
    })
  }

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    host?.remove()
    host = undefined
  })

  test('an app dock lane bleeds the sections to the content end less the lane width', () => {
    mountUnderLane('app')

    expect(parseFloat(computedStyleOf(wrapper, 'splash').marginRight)).toBe(-(150 - 107))
  })

  test('an OS dock lane bleeds the sections all the way to the content end', () => {
    mountUnderLane('os')

    expect(parseFloat(computedStyleOf(wrapper, 'splash').marginRight)).toBe(-150)
  })
})
