import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { ref } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const mockOnSubmit = vi.fn()
const changeCardState = {
  is_loading: ref(false),
  is_submitting: ref(false),
  is_ready: ref(true),
  load_error: ref(false)
}

vi.mock('gsap', () => ({
  gsap: {
    set: vi.fn(),
    to: vi.fn((_el, opts) => opts?.onComplete?.()),
    fromTo: vi.fn((_el, _from, opts) => opts?.onComplete?.())
  }
}))

const { mockUseChangeCard, mockPolicy, mockOpenExternal } = vi.hoisted(() => ({
  mockUseChangeCard: vi.fn(),
  mockPolicy: { payments: 'in-app' },
  mockOpenExternal: vi.fn()
}))

vi.mock('@/views/settings/tab-subscription/use-change-cc', () => ({
  useChangeCard: mockUseChangeCard
}))

vi.mock('@/platform/policy', () => ({ policy: mockPolicy }))
vi.mock('@/platform/links', () => ({ openExternal: mockOpenExternal }))

import ChangeCardModal from '@/views/settings/tab-subscription/change-cc-modal.vue'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { makeOverlayContext } from '@tests/fixtures/overlay'

// ── Setup ──────────────────────────────────────────────────────────────────────

function mountChangeCardModal({
  has_existing_card = false,
  close = vi.fn(),
  dismiss = vi.fn()
} = {}) {
  return shallowMount(ChangeCardModal, {
    props: { has_existing_card },
    global: {
      stubs: {
        DialogCard: false,
        DialogCardHeader: false,
        DialogCardClose: false,
        DialogCardToolbar: false
      },
      renderStubDefaultSlot: true,
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ close, dismiss }) }
    }
  })
}

beforeEach(() => {
  changeCardState.is_loading.value = false
  changeCardState.is_submitting.value = false
  changeCardState.is_ready.value = true
  changeCardState.load_error.value = false
  mockOnSubmit.mockReset()
  mockPolicy.payments = 'in-app'
  mockOpenExternal.mockReset()
  mockUseChangeCard.mockReset().mockImplementation(() => ({
    is_loading: changeCardState.is_loading,
    is_submitting: changeCardState.is_submitting,
    is_ready: changeCardState.is_ready,
    load_error: changeCardState.load_error,
    onSubmit: mockOnSubmit
  }))
})

// ── has_existing_card locale switching ─────────────────────────────

describe('ChangeCardModal — has_existing_card locale switching', () => {
  test('uses the add-title / add-submit keys when has_existing_card is false', () => {
    const wrapper = mountChangeCardModal({ has_existing_card: false })

    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe('Add a card')
    expect(wrapper.find('[data-testid="change-card-modal__submit"]').text()).toBe('Save card')
  })

  test('uses the change-title / change-submit keys when has_existing_card is true', () => {
    const wrapper = mountChangeCardModal({ has_existing_card: true })

    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe('Change card')
    expect(wrapper.find('[data-testid="change-card-modal__submit"]').text()).toBe('Update card')
  })
})

// ── load states ───────────────────────────────────────────────────────────────

describe('ChangeCardModal — load states', () => {
  test('shows the loading state and hides the submit toolbar while is_loading', () => {
    changeCardState.is_loading.value = true
    const wrapper = mountChangeCardModal()

    expect(wrapper.find('[data-testid="change-card-modal__loading"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="dialog-card__toolbar"]').exists()).toBe(false)
  })

  test('shows the error state and hides the submit toolbar when load_error is true', () => {
    changeCardState.load_error.value = true
    const wrapper = mountChangeCardModal()

    expect(wrapper.find('[data-testid="change-card-modal__error"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="dialog-card__toolbar"]').exists()).toBe(false)
  })

  test('pins the submit button in the dialog-card toolbar once loaded without error', () => {
    const wrapper = mountChangeCardModal()

    const toolbar = wrapper.find('[data-testid="dialog-card__toolbar"]')

    expect(toolbar.exists()).toBe(true)
    expect(toolbar.find('[data-testid="change-card-modal__submit"]').exists()).toBe(true)
  })
})

// ── submit button ─────────────────────────────────────────────────────────────

function findButton(wrapper, testid) {
  return wrapper
    .findAllComponents({ name: 'UiButton' })
    .find((button) => button.attributes('data-testid') === testid)
}

describe('ChangeCardModal — submit button', () => {
  test('is disabled while is_ready is false', () => {
    changeCardState.is_ready.value = false
    const wrapper = mountChangeCardModal()

    expect(findButton(wrapper, 'change-card-modal__submit').props('disabled')).toBe(true)
  })

  test('calls onSubmit from useChangeCard when pressed', () => {
    const wrapper = mountChangeCardModal()

    findButton(wrapper, 'change-card-modal__submit').vm.$emit('press')

    expect(mockOnSubmit).toHaveBeenCalledOnce()
  })
})

// ── close ─────────────────────────────────────────────────────────────────────

describe('ChangeCardModal — close', () => {
  test('close is disabled while is_submitting', () => {
    changeCardState.is_submitting.value = true
    const wrapper = mountChangeCardModal()

    expect(findButton(wrapper, 'dialog-card__close').props('disabled')).toBe(true)
  })

  test('calls dismiss when the close button is pressed', () => {
    const dismiss = vi.fn()
    const wrapper = mountChangeCardModal({ dismiss })

    findButton(wrapper, 'dialog-card__close').vm.$emit('press')

    expect(dismiss).toHaveBeenCalled()
  })
})

describe('ChangeCardModal — payments policy', () => {
  test('in-app payments render the card form and start a setup session', () => {
    const wrapper = mountChangeCardModal()

    expect(mockUseChangeCard).toHaveBeenCalledOnce()
    expect(wrapper.find('[data-testid="change-card-modal__payment-element"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="change-card-modal__submit"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="change-card-modal__in-app"]').exists()).toBe(false)
  })

  test('website payments render no card form and never start a setup session', () => {
    mockPolicy.payments = 'website'
    const wrapper = mountChangeCardModal({ has_existing_card: true })

    expect(mockUseChangeCard).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="change-card-modal__payment-element"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="change-card-modal__submit"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="change-card-modal__loading"]').exists()).toBe(false)
  })

  test('website payments show the notice and the open-site button', () => {
    mockPolicy.payments = 'website'
    const wrapper = mountChangeCardModal({ has_existing_card: true })

    expect(wrapper.find('[data-testid="dialog-card-header__title"]').text()).toBe(
      'Continue on taro-flash.com'
    )
    expect(wrapper.find('[data-testid="change-card-modal__in-app"]').text()).toBe(
      "Payments aren't available in the app yet."
    )
    expect(findButton(wrapper, 'change-card-modal__open-site').text()).toBe('Open taro-flash.com')
  })

  test('pressing open-site dismisses the modal and opens the website', async () => {
    mockPolicy.payments = 'website'
    const dismiss = vi.fn()
    const wrapper = mountChangeCardModal({ dismiss })

    findButton(wrapper, 'change-card-modal__open-site').vm.$emit('press')
    await flushPromises()

    expect(dismiss).toHaveBeenCalledOnce()
    expect(mockOpenExternal).toHaveBeenCalledExactlyOnceWith('https://taro-flash.com')
  })
})
