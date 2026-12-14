import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { defineComponent, h, ref } from 'vue'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { emitSfx } from '@/sfx/bus'
import { hideFooter } from '@/utils/animations/payout-awards'
import { holdPayout } from '@/utils/animations/payout-holds'
import { dealLoot, hideLoot, restLoot } from '@/utils/animations/payout-loot'
import { dealRows, hideRows, restRows } from '@/utils/animations/payout-rows'
import { hideTrack, placeTrack, sweepTrack } from '@/utils/animations/score-track'
import SessionPayoutComponent from '@/views/study-session/session-payout/index.vue'
import SessionHeaderPayoutScore from '@/views/study-session/session-header-payout-score.vue'
import { payoutResultOf } from '@/views/study-session/session-payout/payout'
import { testOutcome, testStanding } from '@tests/fixtures/study-session'
import { usePayoutScoreRelay } from '@/views/study-session/composables/payout-score-relay'
import { PayoutScore } from '@tests/support/views/study-session/sections/session-payout/payout-score/payout-score.js'
import { SessionPayout } from '@tests/support/views/study-session/sections/session-payout/session-payout.js'
import { dialogCardViewportKey } from '@/components/layout-kit/dialog-card/dialog-card-viewport'

const { motion, riseFooter, relay } = vi.hoisted(() => ({
  motion: { reduced: false },
  riseFooter: vi.fn(),
  relay: { handles: null }
}))

vi.mock('@/views/study-session/composables/study-session-context', () => ({
  useStudySessionContext: () => ({ handles: relay.handles })
}))

vi.mock('@/stores/motion', async () => {
  const { motionStoreStub } = await import('@tests/fixtures/motion')
  return {
    useMotionStore: () => motionStoreStub({ prefers_reduced_motion: motion.reduced })
  }
})

vi.mock('@/utils/animations/payout-awards', async (importOriginal) => ({
  ...(await importOriginal()),
  hideFooter: vi.fn(),
  revealFooter: (onEnter) => (el) => riseFooter(el, onEnter)
}))

vi.mock('@/utils/animations/payout-holds', async (importOriginal) => ({
  ...(await importOriginal()),
  holdPayout: vi.fn()
}))

vi.mock('@/utils/animations/payout-loot', () => ({
  dealLoot: vi.fn(),
  hideLoot: vi.fn(),
  restLoot: vi.fn()
}))

vi.mock('@/utils/animations/payout-rows', () => ({
  dealRows: vi.fn(),
  hideRows: vi.fn(),
  restRows: vi.fn()
}))

vi.mock('@/utils/animations/score-track', () => ({
  hideTrack: vi.fn(),
  placeTrack: vi.fn(),
  sweepTrack: vi.fn()
}))

const PAYOUT_PROPS = {
  score: { points: 1000, fortune: 1.25 },
  target: 1000,
  bonuses: [
    { key: 'study.round_cleared', clips: 10 },
    { key: 'study.score_ladder', clips: 5, reach: 1.25 }
  ],
  drops: [],
  beat: 'deal'
}

const Machine = defineComponent({
  inheritAttrs: false,
  setup(_props, { attrs }) {
    const { score, target, ...payout } = attrs
    const beat = ref(attrs.beat)
    const outcome = score && testOutcome({ score, target, bonuses: attrs.bonuses })
    const standing = score && testStanding({ score, target })
    const result = payoutResultOf(outcome, standing)
    const is_dealt = attrs.beat === 'rest' || motion.reduced

    return () => [
      h(SessionHeaderPayoutScore, { result, is_dealt }),
      h(SessionPayoutComponent, {
        ...payout,
        beat: beat.value,
        onDealt: () => (beat.value = 'rest')
      })
    ]
  }
})

const GLOBAL = { provide: { [dialogCardViewportKey]: { value: 'desktop' } } }

const STEPS = [sweepTrack, dealRows, dealLoot, riseFooter]

function mountPayout(props = {}, { driven = true } = {}) {
  const options = { props: { ...PAYOUT_PROPS, ...props }, global: GLOBAL }

  if (!driven) {
    const { score: _score, target: _target, ...payout } = options.props

    return SessionPayout.mount({ ...options, props: payout })
  }

  return SessionPayout.mount_within(Machine, options)
}

let handles

function heldHandle(step) {
  const handle = { step, finished: false }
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
  handle.kill = vi.fn(() => handle.interrupt?.())
  handles.push(handle)
  return handle
}

function passedHold() {
  const handle = heldHandle(holdPayout)
  handle.resolveDone()
  return handle
}

function holdHandles() {
  return handles.filter((handle) => handle.step === holdPayout)
}

async function landHold(index) {
  holdHandles()[index].resolveDone()
  await flushPromises()
}

function heldHolds() {
  vi.mocked(holdPayout).mockImplementation(() => heldHandle(holdPayout))
}

function handleOf(step) {
  return handles.find((handle) => handle.step === step)
}

async function land(step) {
  handleOf(step).resolveDone()
  await flushPromises()
}

async function landAll() {
  for (const step of STEPS) {
    await flushPromises()
    handleOf(step)?.resolveDone()
  }
  await flushPromises()
}

function footerHooks() {
  return { onEnter: vi.mocked(riseFooter).mock.calls[0][1] }
}

function scoreOf(wrapper) {
  return new PayoutScore(wrapper.host)
}

enableAutoUnmount(afterEach)

describe('SessionPayout (index.vue)', () => {
  beforeEach(() => {
    motion.reduced = false
    relay.handles = usePayoutScoreRelay()
    handles = []
    vi.mocked(emitSfx).mockClear()
    for (const step of STEPS) {
      vi.mocked(step)
        .mockReset()
        .mockImplementation(() => heldHandle(step))
    }
    vi.mocked(holdPayout).mockReset().mockImplementation(passedHold)
    for (const mock of [
      hideTrack,
      placeTrack,
      hideRows,
      restRows,
      hideLoot,
      restLoot,
      hideFooter
    ]) {
      vi.mocked(mock).mockReset()
    }
  })

  test('renders the award rows and loot in the content region above the footer, the score in the header', () => {
    const wrapper = mountPayout()

    expect(scoreOf(wrapper).score.exists()).toBe(true)
    expect(wrapper.score.score.exists()).toBe(false)
    expect(wrapper.content_rows.exists()).toBe(true)
    expect(wrapper.loot.section.exists()).toBe(true)
    expect(wrapper.content_footer.exists()).toBe(false)
    expect(wrapper.footer.footer.exists()).toBe(true)
  })

  test('tallies the session score against its target', () => {
    const wrapper = mountPayout()

    expect(scoreOf(wrapper).tally.points.text()).toBe('1,000')
    expect(scoreOf(wrapper).tally.fortune.text()).toBe('1.3')
    expect(scoreOf(wrapper).track.label_texts).toEqual(['1,000', '125%', '1,250'])
  })

  test('shows the clear row first, then the row for the rung the score reached', () => {
    const wrapper = mountPayout({ beat: 'rest' })

    expect(wrapper.rows.keys).toEqual(['study.round_cleared', 'study.score_ladder'])
    expect(wrapper.rows.label_of(0).text()).toBe('Round Cleared')
    expect(wrapper.rows.paperclips_of(0).amount.text()).toBe('10')
    expect(wrapper.rows.label_of(1).text()).toBe('Hit 125% of the Target')
    expect(wrapper.rows.paperclips_of(1).amount.text()).toBe('5')
  })

  test('shows the clear row alone for a round cleared short of the first overshoot rung', () => {
    const bonuses = [{ key: 'study.round_cleared', clips: 10 }]
    const wrapper = mountPayout({ beat: 'rest', score: { points: 1050, fortune: 1 }, bonuses })

    expect(wrapper.rows.keys).toEqual(['study.round_cleared'])
    expect(wrapper.footer.cash_out_amount.text()).toBe('10')
  })

  test('shows no award row below the first rung', () => {
    const wrapper = mountPayout({ beat: 'rest', score: { points: 100, fortune: 1 }, bonuses: [] })

    expect(wrapper.rows.rows).toEqual([])
    expect(wrapper.footer.cash_out_amount.text()).toBe('0')
  })

  test('shows an empty loot grid', () => {
    const wrapper = mountPayout()

    expect(wrapper.loot.heading.text()).toBe('Loot')
    expect(wrapper.loot.items).toEqual([])
  })

  test('shows the drops as loot items with their counts', () => {
    const wrapper = mountPayout({ beat: 'rest', drops: ['grit', 'redemption', 'grit'] })

    expect(wrapper.loot.items.map((item) => item.attributes('data-key'))).toEqual([
      'grit',
      'redemption'
    ])
    expect(wrapper.loot.counts.map((count) => count.text())).toEqual(['2', '1'])
  })

  test('at rest the cash-out total adds up the award rows', () => {
    const wrapper = mountPayout({ beat: 'rest' })

    expect(wrapper.footer.cash_out_amount.text()).toBe('15')
  })

  test('a missing score and target read as nothing earned', () => {
    const wrapper = mountPayout({ beat: 'rest', score: null, target: null, bonuses: [] })

    expect(scoreOf(wrapper).tally.points.text()).toBe('0')
    expect(wrapper.rows.rows).toEqual([])
    expect(wrapper.footer.cash_out_amount.text()).toBe('0')
  })

  test('cash out emits cash-out at once', async () => {
    const wrapper = mountPayout({ beat: 'rest' })

    await wrapper.footer.cash_out.trigger('click')
    await flushPromises()

    expect(wrapper.emitted('cash-out')).toHaveLength(1)
  })

  describe('deal sequence', () => {
    test('hides the bar, rows, loot and footer on mount', () => {
      const wrapper = mountPayout()

      expect(hideTrack).toHaveBeenCalledTimes(1)
      expect(hideRows).toHaveBeenCalledWith(wrapper.rows.row_elements)
      expect(hideLoot).toHaveBeenCalledTimes(1)
      expect(hideFooter).toHaveBeenCalledWith(wrapper.footer.footer.element)
    })

    test('starts by sweeping the bar, with the base then the bonus and the marks it passes', async () => {
      mountPayout()
      await flushPromises()

      const [{ fills, marks }] = vi.mocked(sweepTrack).mock.calls[0]
      expect(fills.map(({ from, to }) => [from, to])).toEqual([
        [0, 1],
        [1, 1.25],
        [1.25, 1.5]
      ])
      expect(fills.map(({ is_anchored }) => is_anchored)).toEqual([false, false, true])
      expect(marks.map(({ at }) => at)).toEqual([1, 1.25, 1.25])
      expect(dealRows).not.toHaveBeenCalled()
    })

    test('runs each step only once the one before it settles', async () => {
      mountPayout()
      await flushPromises()

      await land(sweepTrack)
      expect(dealRows).toHaveBeenCalledTimes(1)
      expect(dealLoot).not.toHaveBeenCalled()

      await land(dealRows)
      expect(dealLoot).toHaveBeenCalledTimes(1)
      expect(riseFooter).not.toHaveBeenCalled()

      await land(dealLoot)
      expect(riseFooter).toHaveBeenCalledTimes(1)
    })

    test('reports dealt only once the whole sequence has played', async () => {
      const wrapper = mountPayout()
      await flushPromises()
      await land(sweepTrack)
      await land(dealRows)
      await land(dealLoot)
      expect(wrapper.emitted('dealt')).toBeUndefined()

      await land(riseFooter)

      expect(wrapper.emitted('dealt')).toHaveLength(1)
    })

    test('plays a deal rung as each row arrives', async () => {
      mountPayout()
      await flushPromises()
      await land(sweepTrack)

      vi.mocked(dealRows).mock.calls[0][1](0)

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual(['payout.deal-1'])
    })

    test('plays the next deal rung as the footer enters', async () => {
      mountPayout()
      await flushPromises()
      await land(sweepTrack)
      await land(dealRows)
      await land(dealLoot)
      vi.mocked(emitSfx).mockClear()

      footerHooks().onEnter()

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual(['payout.deal-3'])
    })

    test('the cash-out chip holds the settled total from the start', async () => {
      const wrapper = mountPayout()
      await flushPromises()
      expect(wrapper.footer.cash_out_chip_amount.text()).toBe('15')

      await landAll()
      expect(wrapper.footer.cash_out_chip_amount.text()).toBe('15')
    })

    test('with no rows the row step passes at once', async () => {
      const wrapper = mountPayout({ score: { points: 100, fortune: 1 }, bonuses: [] })
      await flushPromises()
      await land(sweepTrack)

      expect(dealRows).not.toHaveBeenCalled()
      expect(dealLoot).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('dealt')).toBeUndefined()
    })
  })

  describe('bar chimes', () => {
    test('climbs the deal rungs, one per bar stop', async () => {
      mountPayout()
      await flushPromises()
      await landHold(0)
      const { onStop } = vi.mocked(sweepTrack).mock.calls[0][1]
      vi.mocked(emitSfx).mockClear()

      onStop(0)
      onStop(1)

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual([
        'payout.deal-1',
        'payout.deal-2'
      ])
    })
  })

  describe('holds', () => {
    test('holds before the sweep, the rows, the loot and the footer, in that order', async () => {
      heldHolds()
      mountPayout()
      await flushPromises()

      expect(vi.mocked(holdPayout).mock.calls).toEqual([[0.15]])
      expect(sweepTrack).not.toHaveBeenCalled()

      await landHold(0)
      expect(sweepTrack).toHaveBeenCalledTimes(1)

      await land(sweepTrack)
      expect(vi.mocked(holdPayout).mock.calls.at(-1)).toEqual([0.2])
      expect(dealRows).not.toHaveBeenCalled()

      await landHold(1)
      await land(dealRows)
      expect(vi.mocked(holdPayout).mock.calls.at(-1)).toEqual([0.15])
      expect(dealLoot).not.toHaveBeenCalled()

      await landHold(2)
      await land(dealLoot)
      expect(vi.mocked(holdPayout).mock.calls.at(-1)).toEqual([0.25])
      expect(riseFooter).not.toHaveBeenCalled()

      await landHold(3)
      expect(riseFooter).toHaveBeenCalledTimes(1)
    })

    test('cashing out during a hold stops the sequence there', async () => {
      heldHolds()
      const wrapper = mountPayout()
      await flushPromises()
      await landHold(0)
      await land(sweepTrack)

      await wrapper.footer.cash_out.trigger('click')
      await flushPromises()

      expect(holdHandles()[1].kill).toHaveBeenCalled()
      expect(dealRows).not.toHaveBeenCalled()
      expect(wrapper.emitted('dealt')).toBeUndefined()
      expect(wrapper.emitted('cash-out')).toHaveLength(1)
    })

    test('unmounting during a hold stops the sequence there', async () => {
      heldHolds()
      const wrapper = mountPayout()
      await flushPromises()
      const emitted = () => wrapper.emitted()

      wrapper.unmount()
      await flushPromises()

      expect(holdHandles()[0].kill).toHaveBeenCalled()
      expect(sweepTrack).not.toHaveBeenCalled()
      expect(emitted().dealt).toBeUndefined()
    })
  })

  describe('beats', () => {
    function mountAt(beat, props = {}) {
      return mountPayout({ beat, ...props }, { driven: false })
    }

    test('mounting at rest hides and plays nothing and shows the final total', async () => {
      const wrapper = mountAt('rest')
      await flushPromises()

      for (const mock of [hideTrack, hideRows, hideLoot, hideFooter, ...STEPS]) {
        expect(mock).not.toHaveBeenCalled()
      }
      expect(wrapper.footer.cash_out_chip_amount.text()).toBe('15')
      expect(wrapper.emitted('dealt')).toBeUndefined()
    })

    test('under reduced motion the deal beat completes at once without playing', async () => {
      motion.reduced = true
      const wrapper = mountPayout()
      await flushPromises()

      expect(wrapper.emitted('dealt')).toHaveLength(1)
      for (const mock of [hideTrack, hideRows, hideLoot, hideFooter, ...STEPS]) {
        expect(mock).not.toHaveBeenCalled()
      }
    })

    test('leaving the deal for rest mid-sequence plays it out but reports no dealt', async () => {
      const wrapper = mountAt('deal')
      await flushPromises()

      await wrapper.setProps({ beat: 'rest' })
      await landAll()

      expect(riseFooter).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('dealt')).toBeUndefined()
    })

    test('unmounting mid-sequence cancels it and reports nothing afterwards', async () => {
      const wrapper = mountAt('deal')
      await flushPromises()
      const emitted = () => wrapper.emitted()

      wrapper.unmount()
      await landAll()

      expect(handleOf(dealRows).kill).toHaveBeenCalled()
      expect(dealLoot).not.toHaveBeenCalled()
      expect(emitted().dealt).toBeUndefined()
    })
  })

  describe('cash flow', () => {
    test('cashing out mid-sweep lands the bar, shows the rest and stops the sequence', async () => {
      const wrapper = mountPayout()
      await flushPromises()

      await wrapper.footer.cash_out.trigger('click')
      await landAll()

      expect(handleOf(sweepTrack).kill).toHaveBeenCalled()
      expect(placeTrack).toHaveBeenCalled()
      expect(restRows).toHaveBeenCalledWith(wrapper.rows.row_elements)
      expect(restLoot).toHaveBeenCalled()
      expect(dealRows).not.toHaveBeenCalled()
      expect(wrapper.emitted('dealt')).toBeUndefined()
      expect(wrapper.emitted('cash-out')).toHaveLength(1)
    })

    test('cashing out mid-rise leaves the chip on the total', async () => {
      const wrapper = mountPayout()
      await flushPromises()
      await land(sweepTrack)
      await land(dealRows)
      await land(dealLoot)

      await wrapper.footer.cash_out.trigger('click')
      await flushPromises()

      expect(handleOf(riseFooter).kill).toHaveBeenCalled()
      expect(wrapper.footer.cash_out_chip_amount.text()).toBe('15')
      expect(wrapper.emitted('dealt')).toBeUndefined()
      expect(wrapper.emitted('cash-out')).toHaveLength(1)
    })
  })
})
