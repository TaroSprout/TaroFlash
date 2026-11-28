import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import SessionPayout from '@/views/study-session/session-payout/index.vue'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'

const { mockIsLive } = vi.hoisted(() => ({ mockIsLive: vi.fn(() => true) }))

vi.mock('@/views/study-session/deck-resolution', () => ({
  useDeckResolution: () => ({ thresholdFor: () => 24 })
}))

vi.mock('@/utils/animations/payout-awards', async (importOriginal) => {
  const instant = () => ({
    done: Promise.resolve(),
    mark: () => Promise.resolve(),
    cancel: () => {},
    finish: () => {}
  })
  return {
    ...(await importOriginal()),
    dealAward: () => instant,
    cashAward: () => instant,
    riseStack: instant,
    lowerStack: () => {},
    hideFooter: () => {},
    revealFooter: instant
  }
})

vi.mock('@/api/capabilities', () => ({
  useCapabilities: () => ({ isLive: mockIsLive })
}))

function makeResult(overrides = {}) {
  return {
    card_id: 1,
    is_new: false,
    before_interval: 10,
    after_interval: 20,
    lapses: 0,
    passed: true,
    ...overrides
  }
}

const mountPayout = mountFactory(
  SessionPayout,
  { results: [makeResult()], earnings: null },
  { global: { provide: { [dialogCardViewportKey]: { value: 'desktop' } } } }
)

const EARNINGS = { base: 3, bonus: 2, balance: 50, settled: true }

describe('SessionPayout (index.vue)', () => {
  beforeEach(() => {
    mockIsLive.mockReset().mockReturnValue(true)
  })

  test('renders the score section with its stats button', () => {
    const wrapper = mountPayout({
      results: [makeResult({ card_id: 1 }), makeResult({ card_id: 2, passed: false })]
    })

    expect(wrapper.find('[data-testid="session-payout__score"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout__stats-button"]').text()).toContain('1/2')
  })

  test('renders the content region between the score and the footer', () => {
    const wrapper = mountPayout({ earnings: EARNINGS })

    const content = wrapper.find('[data-testid="session-payout__content"]')
    expect(content.find('[data-testid="session-payout__awards"]').exists()).toBe(true)
    expect(content.find('[data-testid="session-payout__footer"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__footer"]').exists()).toBe(true)
  })

  test('the rating bar reflects each result rating', () => {
    const wrapper = mountPayout({
      results: [
        makeResult({ rating: 1, passed: false }),
        makeResult({ rating: 4 }),
        makeResult({ rating: 4 })
      ]
    })

    expect(testidEl(wrapper, 'session-payout__bar-again').element.style.flexGrow).toBe('1')
    expect(testidEl(wrapper, 'session-payout__bar-easy').element.style.flexGrow).toBe('2')
    expect(testidEl(wrapper, 'session-payout__bar-good').element.style.flexGrow).toBe('0')
  })

  test('shows both awards, the cash-out button, and the balance line when earnings are live', () => {
    const wrapper = mountPayout({ earnings: EARNINGS })

    expect(wrapper.find('[data-testid="session-payout__award-base"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout__award-bonus"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout__cash-out"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout__close"]').exists()).toBe(false)
  })

  test('the cash-out total and balance line add up the awards', () => {
    const wrapper = mountPayout({ earnings: EARNINGS })

    const total = wrapper
      .find('[data-testid="session-payout__cash-out"]')
      .find('[data-testid="ui-kit-paperclips__amount"]')
    expect(total.text()).toBe('5')

    const before = wrapper
      .find('[data-testid="session-payout__balance"]')
      .find('[data-testid="ui-kit-paperclips__amount"]')
    expect(before.text()).toBe('45')
    expect(wrapper.find('[data-testid="session-payout__balance-after"]').text()).toBe('50')
  })

  test('hides the balance line while the earnings are unsettled', () => {
    const wrapper = mountPayout({ earnings: { ...EARNINGS, settled: false } })

    expect(wrapper.find('[data-testid="session-payout__balance"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__cash-out"]').exists()).toBe(true)
  })

  test('shows only the awards above zero', () => {
    const wrapper = mountPayout({ earnings: { base: 3, bonus: 0, balance: 50, settled: true } })

    expect(wrapper.find('[data-testid="session-payout__award-base"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout__award-bonus"]').exists()).toBe(false)
  })

  test('shows no awards and a close button when earnings is null', () => {
    const wrapper = mountPayout({ earnings: null })

    expect(wrapper.find('[data-testid="session-payout__awards"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__cash-out"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__close"]').exists()).toBe(true)
  })

  test('shows no awards and a close button when the session_rewards capability is off', () => {
    mockIsLive.mockReturnValue(false)
    const wrapper = mountPayout({ earnings: EARNINGS })

    expect(wrapper.find('[data-testid="session-payout__awards"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__balance"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__close"]').exists()).toBe(true)
  })

  test('shows a close button when both awards are zero', () => {
    const wrapper = mountPayout({ earnings: { base: 0, bonus: 0, balance: 50, settled: true } })

    expect(wrapper.find('[data-testid="session-payout__close"]').exists()).toBe(true)
  })

  test('pressing the stats button emits open-stats', async () => {
    const wrapper = mountPayout()

    await wrapper.find('[data-testid="session-payout__stats-button"]').trigger('click')

    expect(wrapper.emitted('open-stats')).toHaveLength(1)
  })

  test('pressing close emits close', async () => {
    const wrapper = mountPayout()

    await wrapper.find('[data-testid="session-payout__close"]').trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('cash out emits close once the cash motion has finished', async () => {
    const wrapper = mountPayout({ earnings: EARNINGS })

    await wrapper.find('[data-testid="session-payout__cash-out"]').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
