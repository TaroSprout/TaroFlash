import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'
import { emitSfx } from '@/sfx/bus'
import { cashAward, dealAward, lowerStack, riseStack } from '@/utils/animations/payout-awards'

vi.mock('vue-i18n', async (importOriginal) => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { ...(await importOriginal()), useI18n: () => ({ t: echoT }) }
})

vi.mock('@/utils/animations/payout-awards', async (importOriginal) => ({
  ...(await importOriginal()),
  dealAward: vi.fn(),
  cashAward: vi.fn(),
  riseStack: vi.fn(),
  lowerStack: vi.fn()
}))

const BASE = { key: 'base', label_key: 'session-summary.earnings.heading', amount: 3 }
const BONUS = { key: 'bonus', label_key: 'session-summary.earnings.bonus-label', amount: 2 }

const mountStack = mountFactory(PayoutAwardStack, {
  awards: [BASE, BONUS],
  is_dealt: false
})

let handles

function fakeHandle() {
  const marks = new Map()
  const handle = {
    resolveMark(name) {
      marks.get(name).resolve()
    },
    cancel: vi.fn(),
    finish: vi.fn(),
    done: undefined,
    mark: (name) => {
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
  handle.mark('arrive')
  handle.done = new Promise((resolve) => {
    handle.resolveDone = resolve
  })
  handles.push(handle)
  return handle
}

function manyAwards(count) {
  return Array.from({ length: count }, (_, i) => ({ ...BONUS, key: `bonus-${i}`, amount: i + 1 }))
}

function isFront(wrapper, key) {
  return testidEl(wrapper, `session-payout__award-${key}`)
    .find('[data-front]')
    .attributes('data-front')
}

describe('payout-award-stack', () => {
  beforeEach(() => {
    handles = []
    vi.mocked(emitSfx).mockClear()
    vi.mocked(dealAward)
      .mockReset()
      .mockImplementation(() => fakeHandle)
    vi.mocked(cashAward)
      .mockReset()
      .mockImplementation(() => fakeHandle)
    vi.mocked(riseStack)
      .mockReset()
      .mockImplementation(() => fakeHandle())
    vi.mocked(lowerStack).mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('rendering', () => {
    test('renders nothing when there are no awards', () => {
      const wrapper = mountStack({ awards: [] })

      expect(wrapper.find('[data-testid="session-payout__awards"]').exists()).toBe(false)
    })

    test('renders one card per award with its label and amount', () => {
      const wrapper = mountStack()

      const base = testidEl(wrapper, 'session-payout__award-base')
      expect(base.find('[data-front]').attributes('aria-label')).toBe(BASE.label_key)
      expect(testidEl(base, 'payout-card-paperclips__amount').text()).toBe('3')
      const bonus = testidEl(wrapper, 'session-payout__award-bonus')
      expect(bonus.find('[data-front]').attributes('aria-label')).toBe(BONUS.label_key)
    })

    test('renders only the awards it is given', () => {
      const wrapper = mountStack({ awards: [BONUS] })

      expect(wrapper.find('[data-testid="session-payout__award-base"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="session-payout__award-bonus"]').exists()).toBe(true)
    })

    test('stacks cards in award order via z-index', () => {
      const wrapper = mountStack()

      expect(testidEl(wrapper, 'session-payout__award-base').element.style.zIndex).toBe('0')
      expect(testidEl(wrapper, 'session-payout__award-bonus').element.style.zIndex).toBe('1')
    })

    test('before the deal the front-most card is none; once dealt it is the last', () => {
      const undealt = mountStack({ is_dealt: false })
      const dealt = mountStack({ is_dealt: true })

      expect(isFront(undealt, 'base')).toBe('false')
      expect(isFront(undealt, 'bonus')).toBe('false')
      expect(isFront(dealt, 'base')).toBe('false')
      expect(isFront(dealt, 'bonus')).toBe('true')
    })
  })

  describe('mount and dealt transitions', () => {
    test('lowers the stack on mount while not dealt', () => {
      const wrapper = mountStack({ is_dealt: false })

      expect(lowerStack).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__awards').element)
    })

    test('does not lower the stack when it mounts already dealt', () => {
      mountStack({ is_dealt: true })

      expect(lowerStack).not.toHaveBeenCalled()
    })

    test('rises the stack when is_dealt becomes true', async () => {
      const wrapper = mountStack({ is_dealt: false })

      await wrapper.setProps({ is_dealt: true })

      expect(riseStack).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__awards').element)
    })

    test('cancels the rise when unmounted', async () => {
      const wrapper = mountStack({ is_dealt: false })
      await wrapper.setProps({ is_dealt: true })
      const rise = handles[0]

      wrapper.unmount()

      expect(rise.cancel).toHaveBeenCalledTimes(1)
    })
  })

  describe('deal', () => {
    function stubLayout({ offsets, stage_height }) {
      vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function () {
        return offsets[this.dataset.testid] ?? 0
      })
      vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function () {
        return { clientHeight: stage_height }
      })
    }

    test('builds one deal motion per card, measuring peek from card offsets and stage from the payout root', () => {
      const wrapper = mountStack()
      stubLayout({
        offsets: {
          'session-payout__award-base': 10,
          'session-payout__award-bonus': 40,
          'session-payout__awards': 120
        },
        stage_height: 500
      })

      wrapper.vm.deal()

      expect(dealAward).toHaveBeenCalledTimes(2)
      expect(dealAward.mock.calls[0][0]).toBe(0)
      expect(dealAward.mock.calls[1][0]).toBe(1)
      expect(dealAward.mock.calls[0][1]).toEqual({ count: 2, peek: 30, stage: 380 })
    })

    test('a single card measures a zero peek', () => {
      const wrapper = mountStack({ awards: [BASE] })
      stubLayout({ offsets: {}, stage_height: 500 })

      wrapper.vm.deal()

      expect(dealAward.mock.calls[0][1].peek).toBe(0)
    })

    test('plays deal-1 through deal-5 by card index as each card appears', () => {
      const wrapper = mountStack({ awards: manyAwards(5) })

      wrapper.vm.deal()
      dealAward.mock.calls.forEach((call) => call[2]())

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual([
        'payout.deal-1',
        'payout.deal-2',
        'payout.deal-3',
        'payout.deal-4',
        'payout.deal-5'
      ])
    })

    test('clamps to deal-5 for every card past the fifth', () => {
      const wrapper = mountStack({ awards: manyAwards(7) })

      wrapper.vm.deal()
      dealAward.mock.calls.slice(4).forEach((call) => call[2]())

      expect(vi.mocked(emitSfx).mock.calls.map((call) => call[0])).toEqual([
        'payout.deal-5',
        'payout.deal-5',
        'payout.deal-5'
      ])
    })

    test('the front card advances with each arrive mark', async () => {
      const wrapper = mountStack({ is_dealt: false })

      wrapper.vm.deal()
      await nextTick()
      expect(isFront(wrapper, 'base')).toBe('false')
      expect(isFront(wrapper, 'bonus')).toBe('false')

      handles[0].resolveMark('arrive')
      await flushPromises()
      expect(isFront(wrapper, 'base')).toBe('true')
      expect(isFront(wrapper, 'bonus')).toBe('false')

      handles[1].resolveMark('arrive')
      await flushPromises()
      expect(isFront(wrapper, 'base')).toBe('false')
      expect(isFront(wrapper, 'bonus')).toBe('true')
    })

    test('resolves once every card motion is done', async () => {
      const wrapper = mountStack()
      const settled = vi.fn()

      wrapper.vm.deal().then(settled)
      handles[0].resolveDone()
      await flushPromises()
      expect(settled).not.toHaveBeenCalled()

      handles[1].resolveDone()
      await flushPromises()
      expect(settled).toHaveBeenCalledTimes(1)
    })

    test('cancel stops every running card motion', () => {
      const wrapper = mountStack()

      wrapper.vm.deal()
      wrapper.vm.cancel()

      expect(handles[0].cancel).toHaveBeenCalledTimes(1)
      expect(handles[1].cancel).toHaveBeenCalledTimes(1)
    })
  })

  describe('cash', () => {
    test('runs a cash motion per card and no card is the front while cashing', async () => {
      const wrapper = mountStack({ is_dealt: true })
      expect(isFront(wrapper, 'bonus')).toBe('true')

      wrapper.vm.cash()
      await nextTick()

      expect(cashAward).toHaveBeenCalledTimes(2)
      expect(isFront(wrapper, 'base')).toBe('false')
      expect(isFront(wrapper, 'bonus')).toBe('false')
    })
  })
})
