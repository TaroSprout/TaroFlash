import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import { resolvedHandle } from '@tests/helpers/motion-handle'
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

const EARNINGS = { base: 3, bonus: 2, balance: 50, settled: true }

let handles
let revealMotion

function controlledHandle() {
  const marks = new Map()
  const handle = {
    resolveMark(name) {
      marks.get(name).resolve()
    },
    cancel: vi.fn(),
    finish: vi.fn(),
    mark(name) {
      if (!marks.has(name)) {
        let resolve
        const promise = new Promise((r) => {
          resolve = r
        })
        marks.set(name, { promise, resolve })
      }
      return marks.get(name).promise
    }
  }
  handle.done = new Promise((resolve) => {
    handle.resolveDone = resolve
  })
  handles.push(handle)
  return handle
}

const CARD_TESTID = { base: 'payout-card-paperclips', bonus: 'payout-card-bonus' }

function isFront(wrapper, key) {
  return testidEl(testidEl(wrapper, `session-payout__award-${key}`), CARD_TESTID[key]).attributes(
    'data-front'
  )
}

enableAutoUnmount(afterEach)

describe('SessionPayout (index.vue)', () => {
  beforeEach(() => {
    handles = []
    vi.mocked(fillScore)
      .mockReset()
      .mockImplementation(() => resolvedHandle)
    vi.mocked(morphScore)
      .mockReset()
      .mockImplementation(() => resolvedHandle)
    vi.mocked(placeScore).mockReset()
    mockIsLive.mockReset().mockReturnValue(true)
    vi.mocked(emitSfx).mockClear()
    vi.mocked(dealAward)
      .mockReset()
      .mockImplementation(() => resolvedHandle)
    vi.mocked(cashAward)
      .mockReset()
      .mockImplementation(() => resolvedHandle)
    vi.mocked(riseStack).mockReset().mockImplementation(resolvedHandle)
    revealMotion = vi.fn(resolvedHandle)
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

    test('builds one deal motion per card, measuring peek from card offsets and stage from the payout root', async () => {
      stubLayout({
        offsets: {
          'session-payout__award-base': 10,
          'session-payout__award-bonus': 40,
          'session-payout__awards': 120
        },
        stage_height: 500
      })

      mountPayout({ earnings: EARNINGS })
      await flushPromises()

      expect(dealAward).toHaveBeenCalledTimes(2)
      expect(dealAward.mock.calls[0][0]).toBe(0)
      expect(dealAward.mock.calls[1][0]).toBe(1)
      expect(dealAward.mock.calls[0][1]).toEqual({ count: 2, peek: 30, stage: 380 })
    })

    test('a single card measures a zero peek', async () => {
      stubLayout({ offsets: {}, stage_height: 500 })

      mountPayout({ earnings: { ...EARNINGS, bonus: 0 } })
      await flushPromises()

      expect(dealAward.mock.calls[0][1].peek).toBe(0)
    })

    test('plays deal-1 then deal-2 by card index as each card appears', async () => {
      mountPayout({ earnings: EARNINGS })
      await flushPromises()

      dealAward.mock.calls.forEach((call) => call[2]())

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual([
        'payout.deal-1',
        'payout.deal-2'
      ])
    })

    test('plays the next deal rung as the cash-out button enters', async () => {
      mountPayout({ earnings: EARNINGS })
      await flushPromises()
      dealAward.mock.calls.forEach((call) => call[2]())
      vi.mocked(emitSfx).mockClear()

      const [onEnter] = vi.mocked(revealFooter).mock.calls[0]
      onEnter()

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual(['payout.deal-3'])
    })

    test('plays nothing as the close footer enters with zero awards', async () => {
      mountPayout({ earnings: null })
      await flushPromises()

      expect(revealFooter).toHaveBeenCalledWith(undefined)
    })

    test('the front card advances with each card arrival', async () => {
      holdDeal()
      const wrapper = mountPayout({ earnings: EARNINGS })
      await flushPromises()
      expect(isFront(wrapper, 'base')).toBe('false')
      expect(isFront(wrapper, 'bonus')).toBe('false')

      dealAward.mock.calls[0][2]()
      await flushPromises()
      expect(isFront(wrapper, 'base')).toBe('true')
      expect(isFront(wrapper, 'bonus')).toBe('false')

      dealAward.mock.calls[1][2]()
      await flushPromises()
      expect(isFront(wrapper, 'base')).toBe('false')
      expect(isFront(wrapper, 'bonus')).toBe('true')
    })

    test('rises the stack and reveals the footer only once every card motion is done', async () => {
      holdDeal()
      const wrapper = mountPayout({ earnings: EARNINGS })
      await flushPromises()

      handles[0].resolveDone()
      await flushPromises()
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()

      handles[1].resolveDone()
      await flushPromises()

      expect(riseStack).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__awards').element)
      expect(revealMotion).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__footer').element)
    })

    test('lowers the stack and hides the footer on mount while the deal is pending', () => {
      const wrapper = mountPayout({ earnings: EARNINGS })

      expect(lowerStack).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__awards').element)
      expect(hideFooter).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__footer').element)
    })

    test('unmounting cancels the running deal motions', async () => {
      holdDeal()
      const wrapper = mountPayout({ earnings: EARNINGS })
      await flushPromises()

      wrapper.unmount()

      expect(handles[0].cancel).toHaveBeenCalledTimes(1)
      expect(handles[1].cancel).toHaveBeenCalledTimes(1)
    })

    test('unmounting cancels the rise and the reveal', async () => {
      const rise = resolvedHandle()
      const reveal = resolvedHandle()
      vi.mocked(riseStack).mockReturnValue(rise)
      revealMotion.mockReturnValue(reveal)
      const wrapper = mountPayout({ earnings: EARNINGS })
      await flushPromises()

      wrapper.unmount()

      expect(rise.cancel).toHaveBeenCalledTimes(1)
      expect(reveal.cancel).toHaveBeenCalledTimes(1)
    })
  })

  describe('score flow', () => {
    function holdScore(build) {
      vi.mocked(build).mockImplementation(() => controlledHandle)
    }

    test('places the score against the payout root and fills it on mount', () => {
      const wrapper = mountPayout({ earnings: EARNINGS })

      expect(placeScore).toHaveBeenCalledWith(
        testidEl(wrapper, 'session-payout__score-dock').element,
        expect.objectContaining({ track: testidEl(wrapper, 'session-payout__bar').element }),
        expect.any(Object)
      )
      expect(fillScore).toHaveBeenCalledTimes(1)
    })

    test('holds the deal and the morph until the fill resolves, then starts both together', async () => {
      holdScore(fillScore)
      mountPayout({ earnings: EARNINGS })
      await flushPromises()

      expect(morphScore).not.toHaveBeenCalled()
      expect(dealAward).not.toHaveBeenCalled()

      handles[0].resolveDone()
      await flushPromises()

      expect(morphScore).toHaveBeenCalledTimes(1)
      expect(dealAward).toHaveBeenCalledTimes(2)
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

    test('with zero awards the hero stays once the payout settles', async () => {
      const wrapper = mountPayout({ earnings: null })
      await flushPromises()

      expect(wrapper.find('[data-testid="session-payout__score-heading"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="session-payout__legend"]').exists()).toBe(false)
    })

    test('unmounting mid-fill cancels the score motion', async () => {
      holdScore(fillScore)
      const wrapper = mountPayout({ earnings: EARNINGS })
      await flushPromises()

      wrapper.unmount()

      expect(handles[0].cancel).toHaveBeenCalled()
    })
  })

  describe('cash flow', () => {
    test('cashing out mid-deal cancels the deal motions and skips the rise and reveal', async () => {
      vi.mocked(dealAward).mockImplementation(() => controlledHandle)
      const wrapper = mountPayout({ earnings: EARNINGS })
      await flushPromises()

      await testidEl(wrapper, 'session-payout__cash-out').trigger('click')
      handles.forEach((handle) => handle.resolveDone())
      await flushPromises()

      expect(handles[0].cancel).toHaveBeenCalledTimes(1)
      expect(handles[1].cancel).toHaveBeenCalledTimes(1)
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test('runs a cash motion per card and no card is the front while cashing', async () => {
      vi.mocked(cashAward).mockImplementation(() => controlledHandle)
      const wrapper = mountPayout({ earnings: EARNINGS })
      await flushPromises()
      dealAward.mock.calls.forEach((call) => call[2]())
      await flushPromises()
      expect(isFront(wrapper, 'bonus')).toBe('true')

      await testidEl(wrapper, 'session-payout__cash-out').trigger('click')

      expect(cashAward).toHaveBeenCalledTimes(2)
      expect(isFront(wrapper, 'base')).toBe('false')
      expect(isFront(wrapper, 'bonus')).toBe('false')
      expect(wrapper.emitted('close')).toBeUndefined()
    })
  })
})
