import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { ref } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────
// Real refs so the template's auto-unwrap kicks in — vi.mock factories are
// registered eagerly but only invoked once `use-checkout` is first imported
// (by `Checkout` below), by which point the `vue` import has resolved.

const mockOnSubmit = vi.fn()
const checkoutState = {
  status: ref('form'),
  is_ready: ref(true)
}
const mediaState = { is_mobile: ref(false) }

vi.mock('gsap', () => ({
  gsap: {
    set: vi.fn(),
    to: vi.fn((_el, opts) => opts?.onComplete?.()),
    fromTo: vi.fn((_el, _from, opts) => opts?.onComplete?.())
  }
}))

const { mockUseCheckout, mockPolicy, mockOpenExternal } = vi.hoisted(() => ({
  mockUseCheckout: vi.fn(),
  mockPolicy: { payments: 'in-app' },
  mockOpenExternal: vi.fn()
}))

vi.mock('@/components/billing/checkout-modal/use-checkout', () => ({
  useCheckout: mockUseCheckout
}))

vi.mock('@/platform/policy', () => ({ policy: mockPolicy }))
vi.mock('@/platform/links', () => ({ openExternal: mockOpenExternal }))

// dialog-card's provideDialogCardViewport calls useMatchMedia under the hood —
// mocking it here lets tests flip the resolved viewport for checkout's default
// 'w<sm | h<sm' query.
const capturedQueries = []
vi.mock('@/composables/ui/media-query', () => ({
  useMatchMedia: vi.fn(() => ({ value: false })),
  useMediaQuery: vi.fn((query) => {
    capturedQueries.push(query)
    return mediaState.is_mobile
  })
}))

import Checkout from '@/components/billing/checkout-modal/index.vue'
import CheckoutFooter from '@/components/billing/checkout-modal/checkout-footer.vue'
import UiButton from '@/components/ui-kit/button.vue'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import { OVERLAY_CONTEXT_KEY } from '@/composables/overlay/overlay-context'
import { makeOverlayContext } from '@tests/fixtures/overlay'

// ── Setup ──────────────────────────────────────────────────────────────────────

function mountCheckout(overrides = {}, { renderStubDefaultSlot = false } = {}) {
  return shallowMount(Checkout, {
    global: {
      stubs: {
        DialogCard: false,
        DialogCardHeader: false,
        DialogCardPager: false,
        DialogCardBody: false,
        ScrollRegion: false,
        OverlaySurface: false
      },
      renderStubDefaultSlot,
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext(overrides) }
    }
  })
}

beforeEach(() => {
  checkoutState.status.value = 'form'
  checkoutState.is_ready.value = true
  mediaState.is_mobile.value = false
  mockOnSubmit.mockReset()
  capturedQueries.length = 0
  mockPolicy.payments = 'in-app'
  mockOpenExternal.mockReset()
  mockUseCheckout.mockReset().mockImplementation(() => ({
    status: checkoutState.status,
    is_ready: checkoutState.is_ready,
    onSubmit: mockOnSubmit
  }))
})

describe('Checkout — payments policy', () => {
  test('in-app payments render the payment form and start a checkout session', () => {
    const wrapper = mountCheckout()

    expect(mockUseCheckout).toHaveBeenCalledOnce()
    expect(wrapper.find('[data-testid="checkout__payment-element"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="checkout-in-app"]').exists()).toBe(false)
  })

  test('website payments render no payment form and never start a checkout session', () => {
    mockPolicy.payments = 'website'
    const wrapper = mountCheckout()

    expect(mockUseCheckout).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="checkout"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="checkout__payment-element"]').exists()).toBe(false)
    expect(wrapper.findComponent(CheckoutFooter).exists()).toBe(false)
  })

  test('website payments show the notice and the open-site button', () => {
    mockPolicy.payments = 'website'
    const wrapper = mountCheckout({}, { renderStubDefaultSlot: true })

    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe(
      'Continue on taro-flash.com'
    )
    expect(wrapper.find('[data-testid="checkout-in-app__body"]').text()).toBe(
      "Payments aren't available in the app yet."
    )
    expect(wrapper.find('[data-testid="checkout-in-app__open-site"]').text()).toBe(
      'Open taro-flash.com'
    )
  })

  test('pressing open-site dismisses the modal and opens the website', async () => {
    mockPolicy.payments = 'website'
    const dismiss = vi.fn()
    const wrapper = mountCheckout({ dismiss })

    wrapper
      .findAllComponents(UiButton)
      .find((button) => button.attributes('data-testid') === 'checkout-in-app__open-site')
      .vm.$emit('press')
    await flushPromises()

    expect(dismiss).toHaveBeenCalledOnce()
    expect(mockOpenExternal).toHaveBeenCalledExactlyOnceWith('https://taro-flash.com')
  })
})

// ── Header ──────────────────────────────────────────────────────────────────────

describe('Checkout — header', () => {
  test('renders while not in the success status', () => {
    const wrapper = mountCheckout()
    expect(wrapper.find('[data-testid="dialog-card-header"]').exists()).toBe(true)
  })

  test('is absent while status is success', async () => {
    checkoutState.status.value = 'success'
    const wrapper = mountCheckout()
    await flushPromises()
    expect(wrapper.find('[data-testid="dialog-card-header"]').exists()).toBe(false)
  })

  test('close button is disabled only while confirming', () => {
    checkoutState.status.value = 'confirming'
    const wrapper = mountCheckout()
    const closeButton = wrapper.findComponent(UiButton)
    expect(closeButton.props('disabled')).toBe(true)
  })

  test('close button is enabled while loading', () => {
    checkoutState.status.value = 'loading'
    const wrapper = mountCheckout()
    const closeButton = wrapper.findComponent(UiButton)
    expect(closeButton.props('disabled')).toBe(false)
  })

  test('close button is enabled while error', () => {
    checkoutState.status.value = 'error'
    const wrapper = mountCheckout()
    const closeButton = wrapper.findComponent(UiButton)
    expect(closeButton.props('disabled')).toBe(false)
  })

  test('pressing the close button routes through the overlay context dismiss, not a direct close', () => {
    const dismiss = vi.fn()
    const wrapper = mountCheckout({ dismiss })

    wrapper.findComponent(UiButton).vm.$emit('press')

    expect(dismiss).toHaveBeenCalledTimes(1)
  })

  test('renders the title', () => {
    const wrapper = mountCheckout()
    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe(
      'Upgrade your plan'
    )
  })

  test('renders the close-label slot text', () => {
    const wrapper = shallowMount(Checkout, {
      global: {
        stubs: {
          DialogCard: false,
          DialogCardHeader: false,
          DialogCardPager: false,
          OverlaySurface: false
        },
        provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() },
        renderStubDefaultSlot: true
      }
    })
    expect(wrapper.text()).toContain('Close')
  })

  // ── exactly one close button ──────────────────────────────────
  // checkout passes close_label/close_disabled through to dialog-card's own
  // fallback header instead of rendering a second close button of its own.

  test('renders exactly one close button regardless of status', () => {
    ;['loading', 'form', 'error', 'confirming'].forEach((status) => {
      checkoutState.status.value = status
      const wrapper = mountCheckout()
      expect(wrapper.findAll('[data-testid="dialog-card__close"]')).toHaveLength(1)
      wrapper.unmount()
    })
  })

  // ── the overlay-surface backdrop routes through the same dismiss ───────────

  test('a backdrop click on the dialog-card surface routes through the overlay context dismiss', async () => {
    // DialogCard's SFC filename is index.vue, so its inferred component name
    // isn't usable for findComponent({ name }) — resolve it by the imported
    // component reference instead.
    const dismiss = vi.fn()
    const wrapper = mountCheckout({ dismiss })
    expect(wrapper.findComponent(DialogCard).exists()).toBe(true)

    // Checkout forwards data-testid="checkout" onto dialog-card, which lands
    // on the overlay-surface root via fallthrough attrs.
    await wrapper.find('[data-testid="checkout"]').trigger('click')

    expect(dismiss).toHaveBeenCalledTimes(1)
  })
})

// ── Footer ────────────────────────────────────────────────────────────────────

describe('Checkout — footer', () => {
  test('renders while not in the success status', () => {
    const wrapper = mountCheckout()
    expect(wrapper.findComponent(CheckoutFooter).exists()).toBe(true)
  })

  test('is absent while status is success', async () => {
    checkoutState.status.value = 'success'
    const wrapper = mountCheckout()
    await flushPromises()
    expect(wrapper.findComponent(CheckoutFooter).exists()).toBe(false)
  })

  test('submitting the footer calls onSubmit from useCheckout', () => {
    const wrapper = mountCheckout()
    wrapper.findComponent(CheckoutFooter).vm.$emit('submit')
    expect(mockOnSubmit).toHaveBeenCalledOnce()
  })
})

// ── Body / success swap ──────────────────────────────────────────────────────

describe('Checkout — body', () => {
  test('shows the payment form while not in the success status', () => {
    const wrapper = mountCheckout()
    expect(wrapper.find('[data-testid="checkout__body"]').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'SuccessView' }).exists()).toBe(false)
  })

  test('shows only the success view while status is success', async () => {
    checkoutState.status.value = 'success'
    const wrapper = mountCheckout()
    await flushPromises()

    expect(wrapper.find('[data-testid="checkout__body"]').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'SuccessView' }).exists()).toBe(true)
  })
})

// ── Body/success transition ────────────────────────────────────────────────────

describe('Checkout — body/success transition', () => {
  test('swaps from the payment form to the success view when status flips mid-flight', async () => {
    const wrapper = mountCheckout()
    expect(wrapper.find('[data-testid="checkout__body"]').exists()).toBe(true)

    checkoutState.status.value = 'success'
    await flushPromises()

    expect(wrapper.find('[data-testid="checkout__body"]').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'SuccessView' }).exists()).toBe(true)
  })
})

// ── dialog-card-body migration ───────────────────────────────────
// checkout's scroll area is now dialog-card-body itself — it owns the
// overflow/scroll-bar, not a hand-rolled full-bleed div. The footer moved out
// into dialog-card's #toolbar, so it's a sibling of the scroll area, not
// nested inside it.

describe('Checkout — dialog-card-body owns the scroll area', () => {
  test('checkout__scroll-area is rendered by dialog-card-body', () => {
    const wrapper = mountCheckout()
    expect(wrapper.findComponent({ name: 'DialogCardBody' }).attributes('data-testid')).toBe(
      'checkout__scroll-area'
    )
  })

  test('the footer is a sibling of the scroll area, not nested inside it', () => {
    const wrapper = mountCheckout()

    const scrollArea = wrapper.find('[data-testid="checkout__scroll-area"]')
    expect(scrollArea.findComponent(CheckoutFooter).exists()).toBe(false)
    expect(wrapper.findComponent(CheckoutFooter).exists()).toBe(true)
  })

  test('the scroll area still wraps the body', () => {
    const wrapper = mountCheckout()
    const scrollArea = wrapper.find('[data-testid="checkout__scroll-area"]')
    expect(scrollArea.find('[data-testid="checkout__body"]').exists()).toBe(true)
  })

  // The handle is overflow-driven now, not viewport-driven — dialog-card-body
  // hands its overflow to a scroll region, which only draws a handle once the
  // content outgrows the box.

  test('the scroll area hands its overflow to a scroll region', () => {
    const wrapper = mountCheckout()

    const scrollArea = wrapper.find('[data-testid="checkout__scroll-area"]')
    expect(scrollArea.find('[data-testid="scroll-region__scroller"]').exists()).toBe(true)
  })

  test('draws no handle while the checkout content fits its box', () => {
    const wrapper = mountCheckout()
    expect(wrapper.find('[data-testid="scroll-region__handle"]').exists()).toBe(false)
  })
})

// ── dialog-card's own header sits outside the scroll-area ───────
// checkout delegates the header entirely to dialog-card (via show_header /
// close_label / close_disabled) instead of building its own — dialog-card
// always renders the header as a sibling above its body slot, so it's never
// nested inside checkout's own scroll-area.

describe('Checkout — header lives outside the scroll-area, owned by dialog-card', () => {
  test('dialog-card-header is a sibling of checkout__scroll-area, not nested inside it', () => {
    const wrapper = mountCheckout()

    const scrollArea = wrapper.find('[data-testid="checkout__scroll-area"]')
    expect(scrollArea.find('[data-testid="dialog-card-header"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="dialog-card-header"]').exists()).toBe(true)
  })
})

// ── size prop default full_bleed_at ──────────────────────────────

describe('Checkout — dialog-card size default full_bleed_at', () => {
  test('uses the dialog-md point sourced from size="md", not a hardcoded/shared one', () => {
    const wrapper = mountCheckout()
    expect(wrapper.find('[data-testid="checkout"]').attributes('data-sheet-at')).toBe('dialog-md')
  })
})

// ── show_header/close_label/close_disabled passed through ───────

describe('Checkout — header props forwarded to dialog-card', () => {
  test('does not pass show_close_button=false, so dialog-card renders its own fallback close button', () => {
    const wrapper = mountCheckout()
    expect(wrapper.find('[data-testid="dialog-card__close"]').exists()).toBe(true)
  })
})
