import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import { spyAnimation } from '@tests/helpers/motion-animation'
import { emitSfx } from '@/sfx/bus'
import {
  cashAward,
  dealAward,
  hideFooter,
  lowerStack,
  revealFooter,
  riseStack
} from '@/utils/animations/payout-awards'
import { fillScore, morphScore, placeScore } from '@/utils/animations/payout-score'
import SessionPayout from '@/views/study-session/session-payout/index.vue'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'

const { mockIsLive } = vi.hoisted(() => ({ mockIsLive: vi.fn(() => true) }))

vi.mock('@/views/study-session/deck-resolution', () => ({
  useDeckResolution: () => ({ thresholdFor: () => 24 })
}))

vi.mock('@/utils/animations/payout-awards', async (importOriginal) => ({
  ...(await importOriginal()),
  dealAward: vi.fn(),
  cashAward: vi.fn(),
  riseStack: vi.fn(),
  lowerStack: vi.fn(),
  hideFooter: vi.fn(),
  revealFooter: vi.fn()
}))

vi.mock('@/utils/animations/payout-score', async (importOriginal) => ({
  ...(await importOriginal()),
  fillScore: vi.fn(),
  morphScore: vi.fn(),
  placeScore: vi.fn(),
  placeHero: vi.fn(),
  releaseScore: vi.fn()
}))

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

const EARNINGS = {
  awards: { 'study.pass_clip': 2, 'study.close_call': 2, 'study.hot_streak': 1 },
  balance: 50,
  settled: true
}
const NO_EARNINGS = {
  awards: { 'study.pass_clip': 0, 'study.close_call': 0, 'study.hot_streak': 0 },
  balance: 50,
  settled: true
}
const ONE_KIND = { ...NO_EARNINGS, awards: { ...NO_EARNINGS.awards, 'study.pass_clip': 2 } }

let handles
let revealMotion

function controlledHandle() {
  const handle = { finished: false }
  const done = new Promise((resolve) => {
    handle.resolveDone = () => {
      handle.finished = true
      resolve()
    }
  })
  handle.then = (cb) => done.then(() => cb?.())
  handle.eventCallback = (name, fn) => {
    if (name === 'onInterrupt') handle.interrupt = fn
  }
  handle.progress = () => (handle.finished ? 1 : 0)
  handle.cancel = vi.fn(() => handle.interrupt?.())
  handle.kill = handle.cancel
  handles.push(handle)
  return handle
}

function awardKeys(wrapper) {
  return wrapper
    .findAll('[data-testid^="session-payout__award-study."]')
    .map((award) => award.attributes('data-testid').replace('session-payout__award-', ''))
}

function isFront(wrapper) {
  return testidEl(wrapper, 'session-payout__award-card').attributes('data-front')
}

enableAutoUnmount(afterEach)

describe('SessionPayout (index.vue)', () => {
  beforeEach(() => {
    handles = []
    vi.mocked(fillScore)
      .mockReset()
      .mockImplementation(() => spyAnimation)
    vi.mocked(morphScore)
      .mockReset()
      .mockImplementation(() => spyAnimation)
    vi.mocked(placeScore).mockReset()
    mockIsLive.mockReset().mockReturnValue(true)
    vi.mocked(emitSfx).mockClear()
    vi.mocked(dealAward)
      .mockReset()
      .mockImplementation(() => spyAnimation)
    vi.mocked(cashAward)
      .mockReset()
      .mockImplementation(() => spyAnimation)
    vi.mocked(riseStack).mockReset().mockImplementation(spyAnimation)
    revealMotion = vi.fn(spyAnimation)
    vi.mocked(revealFooter)
      .mockReset()
      .mockImplementation(() => revealMotion)
    vi.mocked(lowerStack).mockReset()
    vi.mocked(hideFooter).mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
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

  test('shows one card per earned kind and the cash-out button when earnings are live', () => {
    const wrapper = mountPayout({ earnings: EARNINGS })

    expect(awardKeys(wrapper)).toEqual(['study.pass_clip', 'study.close_call', 'study.hot_streak'])
    expect(wrapper.find('[data-testid="session-payout__award-base"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="session-payout__cash-out"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout__close"]').exists()).toBe(false)
  })

  test('the cash-out total and balance line add up the pass clips, close calls, and hot streaks', () => {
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

  test('shows only the card for the one kind earned, with its count', () => {
    const wrapper = mountPayout({
      earnings: {
        ...NO_EARNINGS,
        awards: { ...NO_EARNINGS.awards, 'study.close_call': 3 }
      }
    })

    expect(awardKeys(wrapper)).toEqual(['study.close_call'])
    expect(testidEl(wrapper, 'session-payout__award-card').attributes('aria-label')).toBe(
      'Close Call'
    )
    expect(testidEl(wrapper, 'payout-card-paperclips__amount').text()).toBe('3')
  })

  test('shows no card for a kind that was not earned', () => {
    const wrapper = mountPayout({
      earnings: {
        ...EARNINGS,
        awards: { ...EARNINGS.awards, 'study.close_call': 0 }
      }
    })

    expect(awardKeys(wrapper)).toEqual(['study.pass_clip', 'study.hot_streak'])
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

  test('shows a close button and no cards when every count is zero', () => {
    const wrapper = mountPayout({ earnings: NO_EARNINGS })

    expect(awardKeys(wrapper)).toEqual([])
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

  describe('deal flow', () => {
    function stubLayout({ offsets, stage_height }) {
      vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function () {
        return offsets[this.dataset.testid] ?? 0
      })
      vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function () {
        return { clientHeight: stage_height }
      })
    }

    function holdDeal() {
      vi.mocked(dealAward).mockImplementation(() => controlledHandle)
    }

    test('builds one deal motion for the card, with a zero peek and the stage measured from the payout root', async () => {
      stubLayout({ offsets: { 'session-payout__awards': 120 }, stage_height: 500 })

      mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      expect(dealAward).toHaveBeenCalledTimes(1)
      expect(dealAward.mock.calls[0][0]).toBe(0)
      expect(dealAward.mock.calls[0][1]).toEqual({ count: 1, peek: 0, stage: 380 })
    })

    test('deals one card per earned kind', async () => {
      mountPayout({ earnings: EARNINGS })
      await flushPromises()

      expect(dealAward.mock.calls.map((call) => call[0])).toEqual([0, 1, 2])
      expect(dealAward.mock.calls.every((call) => call[1].count === 3)).toBe(true)
    })

    test('plays deal-1 as the card appears', async () => {
      mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      dealAward.mock.calls.forEach((call) => call[2]())

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual(['payout.deal-1'])
    })

    test('plays the next deal rung as the cash-out button enters', async () => {
      mountPayout({ earnings: ONE_KIND })
      await flushPromises()
      dealAward.mock.calls.forEach((call) => call[2]())
      vi.mocked(emitSfx).mockClear()

      const [onEnter] = vi.mocked(revealFooter).mock.calls[0]
      onEnter()

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual(['payout.deal-2'])
    })

    test('plays nothing as the close footer enters with zero awards', async () => {
      mountPayout({ earnings: null })
      await flushPromises()

      expect(revealFooter).toHaveBeenCalledWith(undefined)
    })

    test('the card becomes the front once it arrives', async () => {
      holdDeal()
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()
      expect(isFront(wrapper)).toBe('false')

      dealAward.mock.calls[0][2]()
      await flushPromises()
      expect(isFront(wrapper)).toBe('true')
    })

    test('rises the stack and reveals the footer only once the card motion is done', async () => {
      holdDeal()
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()

      handles[0].resolveDone()
      await flushPromises()

      expect(riseStack).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__awards').element)
      expect(revealMotion).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__footer').element)
    })

    test('lowers the stack and hides the footer on mount while the deal is pending', () => {
      const wrapper = mountPayout({ earnings: ONE_KIND })

      expect(lowerStack).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__awards').element)
      expect(hideFooter).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__footer').element)
    })

    test('unmounting cancels the running deal motion', async () => {
      holdDeal()
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      wrapper.unmount()

      expect(handles[0].cancel).toHaveBeenCalledTimes(1)
    })

    test('unmounting cancels the rise and the reveal', async () => {
      const rise = spyAnimation()
      const reveal = spyAnimation()
      vi.mocked(riseStack).mockReturnValue(rise)
      revealMotion.mockReturnValue(reveal)
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      wrapper.unmount()

      expect(rise.kill).toHaveBeenCalledTimes(1)
      expect(reveal.kill).toHaveBeenCalledTimes(1)
    })
  })

  describe('score flow', () => {
    function holdScore(build) {
      vi.mocked(build).mockImplementation(() => controlledHandle)
    }

    test('places the score against the payout root and fills it on mount', () => {
      const wrapper = mountPayout({ earnings: ONE_KIND })

      expect(placeScore).toHaveBeenCalledWith(
        testidEl(wrapper, 'session-payout__score-dock').element,
        expect.objectContaining({ track: testidEl(wrapper, 'session-payout__bar').element }),
        expect.any(Object)
      )
      expect(fillScore).toHaveBeenCalledTimes(1)
    })

    test('holds the deal and the morph until the fill resolves, then starts both together', async () => {
      holdScore(fillScore)
      mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      expect(morphScore).not.toHaveBeenCalled()
      expect(dealAward).not.toHaveBeenCalled()

      handles[0].resolveDone()
      await flushPromises()

      expect(morphScore).toHaveBeenCalledTimes(1)
      expect(dealAward).toHaveBeenCalledTimes(1)
    })

    test('with zero awards it reveals the close footer only once the morph lands', async () => {
      holdScore(morphScore)
      const wrapper = mountPayout({ earnings: null })
      await flushPromises()

      expect(morphScore).toHaveBeenCalledTimes(1)
      expect(revealFooter).not.toHaveBeenCalled()

      handles[0].resolveDone()
      await flushPromises()

      expect(revealMotion).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__footer').element)
      expect(riseStack).not.toHaveBeenCalled()
      expect(testidEl(wrapper, 'session-payout__close').text()).toBe('Close')
    })

    test('with zero awards the hero and legend stay once the payout settles', async () => {
      const wrapper = mountPayout({ earnings: null })
      await flushPromises()

      expect(wrapper.find('[data-testid="session-payout__score-heading"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="session-payout__legend"]').exists()).toBe(true)
    })

    test('unmounting mid-fill cancels the score motion', async () => {
      holdScore(fillScore)
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      wrapper.unmount()

      expect(handles[0].cancel).toHaveBeenCalled()
    })
  })

  describe('cash flow', () => {
    test('cashing out mid-deal cancels the deal motion and skips the rise and reveal', async () => {
      vi.mocked(dealAward).mockImplementation(() => controlledHandle)
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      await testidEl(wrapper, 'session-payout__cash-out').trigger('click')
      handles.forEach((handle) => handle.resolveDone())
      await flushPromises()

      expect(handles[0].cancel).toHaveBeenCalledTimes(1)
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test('runs a cash motion for the card and it is not the front while cashing', async () => {
      vi.mocked(cashAward).mockImplementation(() => controlledHandle)
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()
      dealAward.mock.calls.forEach((call) => call[2]())
      await flushPromises()
      expect(isFront(wrapper)).toBe('true')

      await testidEl(wrapper, 'session-payout__cash-out').trigger('click')

      expect(cashAward).toHaveBeenCalledTimes(1)
      expect(isFront(wrapper)).toBe('false')
      expect(wrapper.emitted('close')).toBeUndefined()
    })
  })
})
