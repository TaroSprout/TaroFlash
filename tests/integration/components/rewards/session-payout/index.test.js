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

const PAYOUT_PROPS = {
  clips: 5,
  balance: 50,
  beat: 'deal'
}

const Machine = defineComponent({
  inheritAttrs: false,
  setup(_props, { attrs }) {
    const beat = ref(attrs.beat)

    return () =>
      h(SessionPayoutComponent, {
        ...attrs,
        beat: beat.value,
        onDealt: () => (beat.value = 'rest')
      })
  }
})

const GLOBAL = { provide: { [dialogCardViewportKey]: { value: 'desktop' } } }

function mountPayout(props = {}, { driven = true } = {}) {
  const options = { props: { ...PAYOUT_PROPS, ...props }, global: GLOBAL }

  if (!driven) return SessionPayout.mount(options)

  return SessionPayout.mount_within(Machine, options)
}

const ONE_KIND = { clips: 2 }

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

  test('renders the content region above the footer', () => {
    const wrapper = mountPayout()

    expect(wrapper.content_awards.exists()).toBe(true)
    expect(wrapper.content_footer.exists()).toBe(false)
    expect(wrapper.footer.footer.exists()).toBe(true)
  })

  test('shows the session score card and the cash-out button', () => {
    const wrapper = mountPayout()

    expect(awardKeys(wrapper)).toEqual(['study.session_score'])
    expect(wrapper.stack.award('base').exists()).toBe(false)
    expect(wrapper.footer.cash_out.exists()).toBe(true)
  })

  test('the cash-out total and balance line add up the banked session score', () => {
    const wrapper = mountPayout()

    const total = wrapper.footer.cash_out_amount
    expect(total.text()).toBe('5')

    const before = wrapper.footer.balance_paperclips.amount
    expect(before.text()).toBe('45')
    expect(wrapper.footer.balance_after.text()).toBe('50')
  })

  test('the session score card shows its label and count', () => {
    const wrapper = mountPayout({ clips: 3 })

    expect(awardKeys(wrapper)).toEqual(['study.session_score'])
    expect(wrapper.stack.award_card.attributes('aria-label')).toBe('Paperclips Paid Out')
    expect(wrapper.stack.award_amount.text()).toBe('3')
  })

  test('a null balance hides only the balance line, keeping the award and the cash-out', () => {
    const wrapper = mountPayout({ balance: null })

    expect(awardKeys(wrapper)).toEqual(['study.session_score'])
    expect(wrapper.footer.balance.exists()).toBe(false)
    expect(wrapper.footer.cash_out_amount.text()).toBe('5')
  })

  test('the balance line appears once a late balance arrives', async () => {
    const wrapper = mountPayout({ balance: null }, { driven: false })

    await wrapper.setProps({ balance: 50 })

    expect(wrapper.footer.balance_paperclips.amount.text()).toBe('45')
    expect(wrapper.footer.balance_after.text()).toBe('50')
  })

  test('cash out emits close once the cash motion has finished', async () => {
    const wrapper = mountPayout()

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

      mountPayout(ONE_KIND)
      await flushPromises()

      expect(dealAward).toHaveBeenCalledTimes(1)
      expect(dealAward.mock.calls[0][0]).toBe(0)
      expect(dealAward.mock.calls[0][1]).toEqual({ count: 1, peek: 0, stage: 380 })
    })

    test('deals the one session score card', async () => {
      mountPayout()
      await flushPromises()

      expect(dealAward.mock.calls.map((call) => call[0])).toEqual([0])
      expect(dealAward.mock.calls.every((call) => call[1].count === 1)).toBe(true)
    })

    test('plays deal-1 as the card appears', async () => {
      mountPayout(ONE_KIND)
      await flushPromises()

      dealAward.mock.calls.forEach((call) => call[2]())

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual(['payout.deal-1'])
    })

    test('plays the next deal rung as the cash-out button enters', async () => {
      mountPayout(ONE_KIND)
      await flushPromises()
      dealAward.mock.calls.forEach((call) => call[2]())
      vi.mocked(emitSfx).mockClear()

      const [onEnter] = vi.mocked(revealFooter).mock.calls[0]
      onEnter()

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual(['payout.deal-2'])
    })

    test('the card becomes the front once it arrives', async () => {
      holdDeal()
      const wrapper = mountPayout(ONE_KIND)
      await flushPromises()
      expect(isFront(wrapper)).toBe('false')

      dealAward.mock.calls[0][2]()
      await flushPromises()
      expect(isFront(wrapper)).toBe('true')
    })

    test('rises the stack and reveals the footer only once the card motion is done', async () => {
      holdDeal()
      const wrapper = mountPayout(ONE_KIND)
      await flushPromises()
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()

      handles[0].resolveDone()
      await flushPromises()

      expect(riseStack).toHaveBeenCalledWith(wrapper.stack.awards.element)
      expect(revealMotion).toHaveBeenCalledWith(wrapper.footer.footer.element)
    })

    test('lowers the stack and hides the footer on mount while the deal is pending', () => {
      const wrapper = mountPayout(ONE_KIND)

      expect(lowerStack).toHaveBeenCalledWith(wrapper.stack.awards.element)
      expect(hideFooter).toHaveBeenCalledWith(wrapper.footer.footer.element)
    })

    test('unmounting cancels the running deal motion', async () => {
      holdDeal()
      const wrapper = mountPayout(ONE_KIND)
      await flushPromises()

      wrapper.unmount()

      expect(handles[0].cancel).toHaveBeenCalledTimes(1)
    })

    test('unmounting cancels the rise and the reveal', async () => {
      const rise = spyAnimation()
      const reveal = spyAnimation()
      vi.mocked(riseStack).mockReturnValue(rise)
      revealMotion.mockReturnValue(reveal)
      const wrapper = mountPayout(ONE_KIND)
      await flushPromises()

      wrapper.unmount()

      expect(rise.kill).toHaveBeenCalledTimes(1)
      expect(reveal.kill).toHaveBeenCalledTimes(1)
    })
  })

  describe('beats', () => {
    function hold(build) {
      vi.mocked(build).mockImplementation(() => controlledHandle)
    }

    function mountAt(beat, props = {}) {
      return mountPayout({ beat, ...props }, { driven: false })
    }

    test('the deal beat deals on mount, reports dealt once the deal lands, then rises at rest', async () => {
      hold(dealAward)
      const wrapper = mountPayout(ONE_KIND)
      await flushPromises()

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
      const wrapper = mountAt('deal', ONE_KIND)
      await flushPromises()

      handles[0].resolveDone()
      await flushPromises()

      expect(wrapper.emitted('dealt')).toHaveLength(1)
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test('mounting at rest plays nothing and shows the cards and the footer', async () => {
      const wrapper = mountAt('rest', ONE_KIND)
      await flushPromises()

      expect(dealAward).not.toHaveBeenCalled()
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
      expect(hideFooter).not.toHaveBeenCalled()
      expect(wrapper.stack.awards_keyed('study.')[0].classes()).not.toContain('opacity-0')
      expect(wrapper.footer.cash_out.exists()).toBe(true)
    })

    test('leaving the deal for rest before it lands neither rises nor reveals', async () => {
      hold(dealAward)
      const wrapper = mountAt('deal', ONE_KIND)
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
      const wrapper = mountPayout(ONE_KIND)
      await flushPromises()

      expect(wrapper.emitted('dealt')).toHaveLength(1)
      expect(dealAward).not.toHaveBeenCalled()
      expect(riseStack).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test('unmounting mid-deal cancels it and reports nothing afterwards', async () => {
      hold(dealAward)
      const wrapper = mountAt('deal', ONE_KIND)
      await flushPromises()
      const emitted = () => wrapper.emitted()

      wrapper.unmount()
      handles.forEach((handle) => handle.resolveDone())
      await flushPromises()

      expect(handles[0].cancel).toHaveBeenCalled()
      expect(emitted().dealt).toBeUndefined()
    })

    test('cashing out mid-deal reports no dealt', async () => {
      hold(dealAward)
      const wrapper = mountAt('deal', ONE_KIND)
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
      const wrapper = mountPayout(ONE_KIND)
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
      const wrapper = mountPayout(ONE_KIND)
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
