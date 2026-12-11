import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { defineComponent, h, ref } from 'vue'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { spyAnimation } from '@tests/helpers/motion-animation'
import { emitSfx } from '@/sfx/bus'
import { hideFooter, revealFooter } from '@/utils/animations/payout-awards'
import { dealRows, hideRows } from '@/utils/animations/payout-rows'
import SessionPayoutComponent from '@/views/study-session/session-payout/index.vue'
import { SessionPayout } from '@tests/support/views/study-session/sections/session-payout/session-payout.js'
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
  hideFooter: vi.fn(),
  revealFooter: vi.fn()
}))

vi.mock('@/utils/animations/payout-rows', () => ({
  dealRows: vi.fn(),
  hideRows: vi.fn()
}))

const PAYOUT_PROPS = {
  score: { points: 1000, fortune: 1.25 },
  target: 1000,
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

function holdDeal() {
  vi.mocked(dealRows).mockImplementation(() => controlledHandle())
}

enableAutoUnmount(afterEach)

describe('SessionPayout (index.vue)', () => {
  beforeEach(() => {
    motion.reduced = false
    handles = []
    vi.mocked(emitSfx).mockClear()
    vi.mocked(dealRows).mockReset().mockImplementation(spyAnimation)
    vi.mocked(hideRows).mockReset()
    revealMotion = vi.fn(spyAnimation)
    vi.mocked(revealFooter)
      .mockReset()
      .mockImplementation(() => revealMotion)
    vi.mocked(hideFooter).mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('renders the score, award rows and loot in the content region above the footer', () => {
    const wrapper = mountPayout()

    expect(wrapper.score.score.exists()).toBe(true)
    expect(wrapper.content_rows.exists()).toBe(true)
    expect(wrapper.loot.section.exists()).toBe(true)
    expect(wrapper.content_footer.exists()).toBe(false)
    expect(wrapper.footer.footer.exists()).toBe(true)
  })

  test('tallies the session score against its target', () => {
    const wrapper = mountPayout()

    expect(wrapper.score.tally.points.text()).toBe('1,000')
    expect(wrapper.score.tally.fortune.text()).toBe('1.3')
    expect(wrapper.score.track.marks.map((mark) => mark.text())).toEqual(['1,000', '125%'])
  })

  test('shows one award row for the rung the score reached', () => {
    const wrapper = mountPayout()

    expect(wrapper.rows.keys).toEqual(['study.score_ladder'])
    expect(wrapper.rows.label_of(0).text()).toBe('Hit 125% of the Target')
    expect(wrapper.rows.paperclips_of(0).amount.text()).toBe('15')
  })

  test('shows no award row below the first rung', () => {
    const wrapper = mountPayout({ score: { points: 100, fortune: 1 } })

    expect(wrapper.rows.rows).toEqual([])
    expect(wrapper.footer.cash_out_amount.text()).toBe('0')
  })

  test('shows an empty loot grid', () => {
    const wrapper = mountPayout()

    expect(wrapper.loot.heading.text()).toBe('Loot')
    expect(wrapper.loot.items).toEqual([])
  })

  test('the cash-out total adds up the award rows', () => {
    const wrapper = mountPayout()

    expect(wrapper.footer.cash_out_amount.text()).toBe('15')
  })

  test('a missing score and target read as nothing earned', () => {
    const wrapper = mountPayout({ score: null, target: null })

    expect(wrapper.score.tally.points.text()).toBe('0')
    expect(wrapper.rows.rows).toEqual([])
    expect(wrapper.footer.cash_out_amount.text()).toBe('0')
  })

  test('cash out emits close at once', async () => {
    const wrapper = mountPayout()

    await wrapper.footer.cash_out.trigger('click')
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  describe('deal flow', () => {
    test('deals the award rows on mount', async () => {
      const wrapper = mountPayout()
      await flushPromises()

      expect(dealRows).toHaveBeenCalledTimes(1)
      expect(dealRows.mock.calls[0][0]).toEqual(wrapper.rows.row_elements)
    })

    test('plays deal-1 as the row arrives', async () => {
      mountPayout()
      await flushPromises()

      dealRows.mock.calls[0][1](0)

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual(['payout.deal-1'])
    })

    test('plays the next deal rung as the cash-out button enters', async () => {
      mountPayout()
      await flushPromises()
      vi.mocked(emitSfx).mockClear()

      const [onEnter] = vi.mocked(revealFooter).mock.calls[0]
      onEnter()

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual(['payout.deal-2'])
    })

    test('reveals the footer only once the rows are dealt', async () => {
      holdDeal()
      const wrapper = mountPayout()
      await flushPromises()
      expect(revealFooter).not.toHaveBeenCalled()

      handles[0].resolveDone()
      await flushPromises()

      expect(revealMotion).toHaveBeenCalledWith(wrapper.footer.footer.element)
    })

    test('hides the rows and the footer on mount while the deal is pending', () => {
      const wrapper = mountPayout()

      expect(hideRows).toHaveBeenCalledWith(wrapper.rows.row_elements)
      expect(hideFooter).toHaveBeenCalledWith(wrapper.footer.footer.element)
    })

    test('with no rows the deal lands at once and the footer still reveals', async () => {
      const wrapper = mountPayout({ score: { points: 100, fortune: 1 } })
      await flushPromises()

      expect(dealRows).not.toHaveBeenCalled()
      expect(wrapper.emitted('dealt')).toHaveLength(1)
      expect(revealMotion).toHaveBeenCalledWith(wrapper.footer.footer.element)
    })

    test('unmounting cancels the running deal motion', async () => {
      holdDeal()
      const wrapper = mountPayout()
      await flushPromises()

      wrapper.unmount()

      expect(handles[0].cancel).toHaveBeenCalled()
    })

    test('unmounting cancels the reveal', async () => {
      const reveal = spyAnimation()
      revealMotion.mockReturnValue(reveal)
      const wrapper = mountPayout()
      await flushPromises()

      wrapper.unmount()

      expect(reveal.kill).toHaveBeenCalledTimes(1)
    })
  })

  describe('beats', () => {
    function mountAt(beat, props = {}) {
      return mountPayout({ beat, ...props }, { driven: false })
    }

    test('the deal beat deals on mount, reports dealt once the deal lands, then reveals at rest', async () => {
      holdDeal()
      const wrapper = mountPayout()
      await flushPromises()

      expect(dealRows).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('dealt')).toBeUndefined()

      handles[0].resolveDone()
      await flushPromises()

      expect(wrapper.emitted('dealt')).toHaveLength(1)
      expect(revealMotion).toHaveBeenCalledWith(wrapper.footer.footer.element)
    })

    test('a landed deal holds off the reveal until the beat moves to rest', async () => {
      holdDeal()
      const wrapper = mountAt('deal')
      await flushPromises()

      handles[0].resolveDone()
      await flushPromises()

      expect(wrapper.emitted('dealt')).toHaveLength(1)
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test('mounting at rest plays nothing and shows the rows and the footer', async () => {
      const wrapper = mountAt('rest')
      await flushPromises()

      expect(dealRows).not.toHaveBeenCalled()
      expect(hideRows).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
      expect(hideFooter).not.toHaveBeenCalled()
      expect(wrapper.rows.keys).toEqual(['study.score_ladder'])
      expect(wrapper.footer.cash_out.exists()).toBe(true)
    })

    test('leaving the deal for rest before it lands does not reveal', async () => {
      holdDeal()
      const wrapper = mountAt('deal')
      await flushPromises()

      await wrapper.setProps({ beat: 'rest' })
      handles[0].resolveDone()
      await flushPromises()

      expect(wrapper.emitted('dealt')).toBeUndefined()
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test('under reduced motion every beat completes at once without playing', async () => {
      motion.reduced = true
      const wrapper = mountPayout()
      await flushPromises()

      expect(wrapper.emitted('dealt')).toHaveLength(1)
      expect(dealRows).not.toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
    })

    test('unmounting mid-deal cancels it and reports nothing afterwards', async () => {
      holdDeal()
      const wrapper = mountAt('deal')
      await flushPromises()
      const emitted = () => wrapper.emitted()

      wrapper.unmount()
      handles.forEach((handle) => handle.resolveDone())
      await flushPromises()

      expect(handles[0].cancel).toHaveBeenCalled()
      expect(emitted().dealt).toBeUndefined()
    })

    test('cashing out mid-deal reports no dealt', async () => {
      holdDeal()
      const wrapper = mountAt('deal')
      await flushPromises()

      await wrapper.footer.cash_out.trigger('click')
      handles.forEach((handle) => handle.resolveDone())
      await flushPromises()

      expect(wrapper.emitted('dealt')).toBeUndefined()
      expect(wrapper.emitted('close')).toHaveLength(1)
    })
  })

  describe('cash flow', () => {
    test('cashing out mid-deal cancels the deal and skips the reveal', async () => {
      holdDeal()
      const wrapper = mountPayout()
      await flushPromises()

      await wrapper.footer.cash_out.trigger('click')
      handles.forEach((handle) => handle.resolveDone())
      await flushPromises()

      expect(handles[0].cancel).toHaveBeenCalled()
      expect(revealFooter).not.toHaveBeenCalled()
    })
  })
})
