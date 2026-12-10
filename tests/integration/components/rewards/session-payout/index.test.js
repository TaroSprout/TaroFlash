import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { defineComponent, h, ref } from 'vue'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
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
import SessionPayoutComponent from '@/components/rewards/session-payout/index.vue'
import { SessionPayout } from '@tests/support/components/rewards/session-payout/session-payout.js'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'

const { motion } = vi.hoisted(() => ({ motion: { reduced: false } }))

vi.mock('@/stores/motion', async () => {
  const { motionStoreStub } = await import('@tests/fixtures/motion')
  return {
    useMotionStore: () => motionStoreStub({ prefers_reduced_motion: motion.reduced })
  }
})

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

const PAYOUT_PROPS = {
  results: [makeResult()],
  tally: { correct: 1, total: 1, new_count: 0 },
  earnings: null,
  beat: 'score'
}

const Machine = defineComponent({
  inheritAttrs: false,
  setup(_props, { attrs }) {
    const beat = ref(attrs.beat)

    return () =>
      h(SessionPayoutComponent, {
        ...attrs,
        beat: beat.value,
        onFilled: (award_count) => (beat.value = award_count > 0 ? 'deal' : 'settle'),
        onDealt: () => (beat.value = 'rest'),
        onSettled: () => (beat.value = 'rest')
      })
  }
})

const GLOBAL = { provide: { [dialogCardViewportKey]: { value: 'desktop' } } }

function mountPayout(props = {}, { driven = true } = {}) {
  const options = { props: { ...PAYOUT_PROPS, ...props }, global: GLOBAL }

  if (!driven) return SessionPayout.mount(options)

  return SessionPayout.mount_within(Machine, options)
}

const EARNINGS = {
  awards: { 'study.session_score': 5 },
  balance: 50
}
const NO_EARNINGS = {
  awards: { 'study.session_score': 0 },
  balance: 50
}
const ONE_KIND = { ...NO_EARNINGS, awards: { 'study.session_score': 2 } }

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
  return wrapper.stack
    .awards_keyed('study.')
    .map((award) => award.attributes('data-testid').replace('session-payout__award-', ''))
}

function isFront(wrapper) {
  return wrapper.stack.award_card.attributes('data-front')
}

enableAutoUnmount(afterEach)

describe('SessionPayout (index.vue)', () => {
  beforeEach(() => {
    motion.reduced = false
    handles = []
    vi.mocked(fillScore)
      .mockReset()
      .mockImplementation(() => spyAnimation)
    vi.mocked(morphScore)
      .mockReset()
      .mockImplementation(() => spyAnimation)
    vi.mocked(placeScore).mockReset()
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
      results: [makeResult({ card_id: 1 }), makeResult({ card_id: 2, passed: false })],
      tally: { correct: 1, total: 2, new_count: 0 }
    })

    expect(wrapper.score.score.exists()).toBe(true)
    expect(wrapper.score.stats_button.text()).toContain('1/2')
  })

  test('renders the content region between the score and the footer', () => {
    const wrapper = mountPayout({ earnings: EARNINGS })

    expect(wrapper.content_awards.exists()).toBe(true)
    expect(wrapper.content_footer.exists()).toBe(false)
    expect(wrapper.footer.footer.exists()).toBe(true)
  })

  test('the rating bar reflects each result rating', () => {
    const wrapper = mountPayout({
      results: [
        makeResult({ rating: 1, passed: false }),
        makeResult({ rating: 4 }),
        makeResult({ rating: 4 })
      ]
    })

    expect(wrapper.score.bar_segment('again').element.style.flexGrow).toBe('1')
    expect(wrapper.score.bar_segment('easy').element.style.flexGrow).toBe('2')
    expect(wrapper.score.bar_segment('good').element.style.flexGrow).toBe('0')
  })

  test('shows the session score card and the cash-out button when earnings are live', () => {
    const wrapper = mountPayout({ earnings: EARNINGS })

    expect(awardKeys(wrapper)).toEqual(['study.session_score'])
    expect(wrapper.stack.award('base').exists()).toBe(false)
    expect(wrapper.footer.cash_out.exists()).toBe(true)
    expect(wrapper.footer.close.exists()).toBe(false)
  })

  test('the cash-out total and balance line add up the banked session score', () => {
    const wrapper = mountPayout({ earnings: EARNINGS })

    const total = wrapper.footer.cash_out_amount
    expect(total.text()).toBe('5')

    const before = wrapper.footer.balance_paperclips.amount
    expect(before.text()).toBe('45')
    expect(wrapper.footer.balance_after.text()).toBe('50')
  })

  test('the session score card shows its label and count', () => {
    const wrapper = mountPayout({
      earnings: { ...NO_EARNINGS, awards: { 'study.session_score': 3 } }
    })

    expect(awardKeys(wrapper)).toEqual(['study.session_score'])
    expect(wrapper.stack.award_card.attributes('aria-label')).toBe('Paperclips Paid Out')
    expect(wrapper.stack.award_amount.text()).toBe('3')
  })

  test('shows no awards and a close button when earnings is null', () => {
    const wrapper = mountPayout({ earnings: null })

    expect(wrapper.stack.awards.exists()).toBe(false)
    expect(wrapper.footer.cash_out.exists()).toBe(false)
    expect(wrapper.footer.close.exists()).toBe(true)
  })

  test('shows a close button and no cards when every count is zero', () => {
    const wrapper = mountPayout({ earnings: NO_EARNINGS })

    expect(awardKeys(wrapper)).toEqual([])
    expect(wrapper.footer.close.exists()).toBe(true)
  })

  test('pressing the stats button emits open-stats', async () => {
    const wrapper = mountPayout()

    await wrapper.score.stats_button.trigger('click')

    expect(wrapper.emitted('open-stats')).toHaveLength(1)
  })

  test('pressing close emits close', async () => {
    const wrapper = mountPayout()

    await wrapper.footer.close.trigger('click')

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('cash out emits close once the cash motion has finished', async () => {
    const wrapper = mountPayout({ earnings: EARNINGS })

    await wrapper.footer.cash_out.trigger('click')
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

    test('deals the one session score card', async () => {
      mountPayout({ earnings: EARNINGS })
      await flushPromises()

      expect(dealAward.mock.calls.map((call) => call[0])).toEqual([0])
      expect(dealAward.mock.calls.every((call) => call[1].count === 1)).toBe(true)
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

      expect(riseStack).toHaveBeenCalledWith(wrapper.stack.awards.element)
      expect(revealMotion).toHaveBeenCalledWith(wrapper.footer.footer.element)
    })

    test('lowers the stack and hides the footer on mount while the deal is pending', () => {
      const wrapper = mountPayout({ earnings: ONE_KIND })

      expect(lowerStack).toHaveBeenCalledWith(wrapper.stack.awards.element)
      expect(hideFooter).toHaveBeenCalledWith(wrapper.footer.footer.element)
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
        wrapper.score.score_dock.element,
        expect.objectContaining({ track: wrapper.score.bar.element }),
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

      expect(revealMotion).toHaveBeenCalledWith(wrapper.footer.footer.element)
      expect(riseStack).not.toHaveBeenCalled()
      expect(wrapper.footer.close.text()).toBe('Close')
    })

    test('with zero awards the hero and legend stay once the payout settles', async () => {
      const wrapper = mountPayout({ earnings: null })
      await flushPromises()

      expect(wrapper.score.score_heading.exists()).toBe(true)
      expect(wrapper.score.legend.exists()).toBe(true)
    })

    test('unmounting mid-fill cancels the score motion', async () => {
      holdScore(fillScore)
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      wrapper.unmount()

      expect(handles[0].cancel).toHaveBeenCalled()
    })
  })

  describe('beats', () => {
    function hold(build) {
      vi.mocked(build).mockImplementation(() => controlledHandle)
    }

    function mountAt(beat, props = {}) {
      return mountPayout({ beat, ...props }, { driven: false })
    }

    test('the score beat fills on mount and reports the award count only once the fill lands', async () => {
      hold(fillScore)
      const wrapper = mountAt('score', { earnings: ONE_KIND })
      await flushPromises()

      expect(fillScore).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('filled')).toBeUndefined()

      handles[0].resolveDone()
      await flushPromises()

      expect(wrapper.emitted('filled')).toEqual([[1]])
      expect(dealAward).not.toHaveBeenCalled()
      expect(morphScore).not.toHaveBeenCalled()
    })

    test('the deal beat morphs and deals, reports dealt once the deal lands, then rises at rest', async () => {
      hold(dealAward)
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      expect(wrapper.emitted('filled')).toEqual([[1]])
      expect(morphScore).toHaveBeenCalledTimes(1)
      expect(dealAward).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('dealt')).toBeUndefined()

      handles[0].resolveDone()
      await flushPromises()

      expect(wrapper.emitted('dealt')).toHaveLength(1)
      expect(riseStack).toHaveBeenCalledWith(wrapper.stack.awards.element)
      expect(revealMotion).toHaveBeenCalledWith(wrapper.footer.footer.element)
    })

    test('a landed deal holds off the rise and reveal until the beat moves to rest', async () => {
      hold(dealAward)
      const wrapper = mountAt('deal', { earnings: ONE_KIND })
      await flushPromises()

      handles[0].resolveDone()
      await flushPromises()

      expect(wrapper.emitted('dealt')).toHaveLength(1)
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test('with no awards the settle beat morphs, reports settled, and reveals the footer at rest', async () => {
      hold(morphScore)
      const wrapper = mountPayout({ earnings: null })
      await flushPromises()

      expect(wrapper.emitted('filled')).toEqual([[0]])
      expect(morphScore).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('settled')).toBeUndefined()
      expect(revealFooter).not.toHaveBeenCalled()

      handles[0].resolveDone()
      await flushPromises()

      expect(wrapper.emitted('settled')).toHaveLength(1)
      expect(revealMotion).toHaveBeenCalledWith(wrapper.footer.footer.element)
      expect(dealAward).not.toHaveBeenCalled()
    })

    test('mounting at rest plays nothing and shows the cards and the footer', async () => {
      const wrapper = mountAt('rest', { earnings: ONE_KIND })
      await flushPromises()

      expect(fillScore).not.toHaveBeenCalled()
      expect(dealAward).not.toHaveBeenCalled()
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
      expect(hideFooter).not.toHaveBeenCalled()
      expect(wrapper.stack.awards_keyed('study.')[0].classes()).not.toContain('opacity-0')
      expect(wrapper.footer.cash_out.exists()).toBe(true)
    })

    test('leaving the deal for rest before it lands neither rises nor reveals', async () => {
      hold(dealAward)
      const wrapper = mountAt('deal', { earnings: ONE_KIND })
      await flushPromises()

      await wrapper.setProps({ beat: 'rest' })
      handles[0].resolveDone()
      await flushPromises()

      expect(wrapper.emitted('dealt')).toBeUndefined()
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test('under reduced motion every beat completes at once without playing', async () => {
      motion.reduced = true
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      expect(wrapper.emitted('filled')).toEqual([[1]])
      expect(wrapper.emitted('dealt')).toHaveLength(1)
      expect(fillScore).not.toHaveBeenCalled()
      expect(dealAward).not.toHaveBeenCalled()
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test.each([
      ['score', fillScore],
      ['deal', dealAward]
    ])('unmounting mid-%s cancels it and reports nothing afterwards', async (beat, build) => {
      hold(build)
      const wrapper = mountAt(beat, { earnings: ONE_KIND })
      await flushPromises()
      const emitted = () => wrapper.emitted()

      wrapper.unmount()
      handles.forEach((handle) => handle.resolveDone())
      await flushPromises()

      expect(handles[0].cancel).toHaveBeenCalled()
      expect(emitted().filled).toBeUndefined()
      expect(emitted().dealt).toBeUndefined()
    })

    test('cashing out mid-deal reports no dealt', async () => {
      hold(dealAward)
      const wrapper = mountAt('deal', { earnings: ONE_KIND })
      await flushPromises()

      await wrapper.footer.cash_out.trigger('click')
      handles.forEach((handle) => handle.resolveDone())
      await flushPromises()

      expect(wrapper.emitted('dealt')).toBeUndefined()
      expect(wrapper.emitted('close')).toHaveLength(1)
    })
  })

  describe('cash flow', () => {
    test('cashing out mid-deal cancels the deal motion and skips the rise and reveal', async () => {
      vi.mocked(dealAward).mockImplementation(() => controlledHandle)
      const wrapper = mountPayout({ earnings: ONE_KIND })
      await flushPromises()

      await wrapper.footer.cash_out.trigger('click')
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

      await wrapper.footer.cash_out.trigger('click')

      expect(cashAward).toHaveBeenCalledTimes(1)
      expect(isFront(wrapper)).toBe('false')
      expect(wrapper.emitted('close')).toBeUndefined()
    })
  })
})
