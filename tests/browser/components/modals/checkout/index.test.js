import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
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
vi.mock('@/platform/media-query', () => ({
  useMatchMedia: vi.fn(() => ({ value: false })),
  useMediaQuery: vi.fn((query) => {
    capturedQueries.push(query)
    return mediaState.is_mobile
  })
}))

import { CheckoutModal } from '@tests/support/components/billing/checkout-modal/checkout-modal.js'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { makeOverlayContext } from '@tests/fixtures/overlay'

// ── Setup ──────────────────────────────────────────────────────────────────────

function mountCheckout(overrides = {}, { renderStubDefaultSlot = false } = {}) {
  return CheckoutModal.mount({
    shallow: true,
    global: {
      stubs: {
        DialogCard: false,
        DialogCardHeader: false,
        DialogCardClose: false,
        DialogCardToolbar: false,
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
    expect(wrapper.payment_element.exists()).toBe(true)
    expect(wrapper.in_app.card.exists()).toBe(false)
  })

  test('website payments render no payment form and never start a checkout session', () => {
    mockPolicy.payments = 'website'
    const wrapper = mountCheckout()

    expect(mockUseCheckout).not.toHaveBeenCalled()
    expect(wrapper.card.exists()).toBe(false)
    expect(wrapper.payment_element.exists()).toBe(false)
    expect(wrapper.footer.exists()).toBe(false)
  })

  test('website payments show the notice and the open-site button', () => {
    mockPolicy.payments = 'website'
    const wrapper = mountCheckout({}, { renderStubDefaultSlot: true })

    expect(wrapper.header.title.text()).toBe('Continue on taro-flash.com')
    expect(wrapper.in_app.body.text()).toBe("Payments aren't available in the app yet.")
    expect(wrapper.in_app.open_site.text()).toBe('Open taro-flash.com')
  })

  test('pressing open-site dismisses the modal and opens the website', async () => {
    mockPolicy.payments = 'website'
    const dismiss = vi.fn()
    const wrapper = mountCheckout({ dismiss })

    wrapper.in_app.open_site_button.vm.$emit('press')
    await flushPromises()

    expect(dismiss).toHaveBeenCalledOnce()
    expect(mockOpenExternal).toHaveBeenCalledExactlyOnceWith('https://taro-flash.com')
  })
})

// ── Header ──────────────────────────────────────────────────────────────────────

describe('Checkout — header', () => {
  test('renders while not in the success status', () => {
    const wrapper = mountCheckout()
    expect(wrapper.header.root.exists()).toBe(true)
  })

  test('is absent while status is success', async () => {
    checkoutState.status.value = 'success'
    const wrapper = mountCheckout()
    await flushPromises()
    expect(wrapper.header.root.exists()).toBe(false)
  })

  test('close button is disabled only while confirming', () => {
    checkoutState.status.value = 'confirming'
    const wrapper = mountCheckout()
    const closeButton = wrapper.button
    expect(closeButton.props('disabled')).toBe(true)
  })

  test('close button is enabled while loading', () => {
    checkoutState.status.value = 'loading'
    const wrapper = mountCheckout()
    const closeButton = wrapper.button
    expect(closeButton.props('disabled')).toBe(false)
  })

  test('close button is enabled while error', () => {
    checkoutState.status.value = 'error'
    const wrapper = mountCheckout()
    const closeButton = wrapper.button
    expect(closeButton.props('disabled')).toBe(false)
  })

  test('pressing the close button routes through the overlay context dismiss, not a direct close', () => {
    const dismiss = vi.fn()
    const wrapper = mountCheckout({ dismiss })

    wrapper.button.vm.$emit('press')

    expect(dismiss).toHaveBeenCalledTimes(1)
  })

  test('renders the title', () => {
    const wrapper = mountCheckout()
    expect(wrapper.header.title.text()).toBe('Upgrade your plan')
  })

  test('renders the close-label slot text', () => {
    const wrapper = CheckoutModal.mount({
      shallow: true,
      global: {
        stubs: {
          DialogCard: false,
          DialogCardHeader: false,
          DialogCardClose: false,
          DialogCardToolbar: false,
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
      expect(wrapper.closes).toHaveLength(1)
      wrapper.unmount()
    })
  })
})

// ── Footer ────────────────────────────────────────────────────────────────────

describe('Checkout — footer', () => {
  test('renders while not in the success status', () => {
    const wrapper = mountCheckout()
    expect(wrapper.footer.exists()).toBe(true)
  })

  test('is absent while status is success', async () => {
    checkoutState.status.value = 'success'
    const wrapper = mountCheckout()
    await flushPromises()
    expect(wrapper.footer.exists()).toBe(false)
  })

  test('submitting the footer calls onSubmit from useCheckout', () => {
    const wrapper = mountCheckout()
    wrapper.footer.vm.$emit('submit')
    expect(mockOnSubmit).toHaveBeenCalledOnce()
  })
})

// ── Body / success swap ──────────────────────────────────────────────────────

describe('Checkout — body', () => {
  test('shows the payment form while not in the success status', () => {
    const wrapper = mountCheckout()
    expect(wrapper.body.exists()).toBe(true)
    expect(wrapper.success_view.exists()).toBe(false)
  })

  test('shows only the success view while status is success', async () => {
    checkoutState.status.value = 'success'
    const wrapper = mountCheckout()
    await flushPromises()

    expect(wrapper.body.exists()).toBe(false)
    expect(wrapper.success_view.exists()).toBe(true)
  })
})

// ── Body/success transition ────────────────────────────────────────────────────

describe('Checkout — body/success transition', () => {
  test('swaps from the payment form to the success view when status flips mid-flight', async () => {
    const wrapper = mountCheckout()
    expect(wrapper.body.exists()).toBe(true)

    checkoutState.status.value = 'success'
    await flushPromises()

    expect(wrapper.body.exists()).toBe(false)
    expect(wrapper.success_view.exists()).toBe(true)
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
    expect(wrapper.dialog_card_body.attributes('data-testid')).toBe('checkout__scroll-area')
  })

  test('the footer is a sibling of the scroll area, not nested inside it', () => {
    const wrapper = mountCheckout()

    const scrollArea = wrapper.scroll_area
    expect(scrollArea.footer.exists()).toBe(false)
    expect(wrapper.footer.exists()).toBe(true)
  })

  test('the scroll area still wraps the body', () => {
    const wrapper = mountCheckout()
    const scrollArea = wrapper.scroll_area
    expect(scrollArea.body.exists()).toBe(true)
  })

  // The handle is overflow-driven now, not viewport-driven — dialog-card-body
  // hands its overflow to a scroll region, which only draws a handle once the
  // content outgrows the box.

  test('the scroll area hands its overflow to a scroll region', () => {
    const wrapper = mountCheckout()

    const scrollArea = wrapper.scroll_area
    expect(scrollArea.scroll_region.scroller.exists()).toBe(true)
  })

  test('draws no handle while the checkout content fits its box', () => {
    const wrapper = mountCheckout()
    expect(wrapper.scroll_handle.exists()).toBe(false)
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

    const scrollArea = wrapper.scroll_area
    expect(scrollArea.header.exists()).toBe(false)
    expect(wrapper.header.root.exists()).toBe(true)
  })
})

// ── size prop default full_bleed_at ──────────────────────────────

// ── show_header/close_label/close_disabled passed through ───────

describe('Checkout — close button placement', () => {
  test('places the close button in the header start slot', () => {
    const wrapper = mountCheckout()
    expect(wrapper.header_start_close.exists()).toBe(true)
  })
})
