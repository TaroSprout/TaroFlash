import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'
import { lowerStack } from '@/utils/animations/payout-awards'

vi.mock('@/utils/animations/payout-awards', async (importOriginal) => ({
  ...(await importOriginal()),
  lowerStack: vi.fn()
}))

const BASE = { key: 'base', label_key: 'session-summary.earnings.heading', amount: 3 }
const BONUS = { key: 'bonus', label_key: 'session-summary.earnings.bonus-label', amount: 2 }

const mountStack = mountFactory(PayoutAwardStack, {
  awards: [BASE, BONUS],
  is_dealt: false
})

const CARD_TESTID = { base: 'payout-card-paperclips', bonus: 'payout-card-bonus' }

function isFront(wrapper, key) {
  return testidEl(wrapper, CARD_TESTID[key]).attributes('data-front')
}

describe('payout-award-stack', () => {
  beforeEach(() => {
    lowerStack.mockReset()
  })

  describe('rendering', () => {
    test('renders nothing when there are no awards', () => {
      const wrapper = mountStack({ awards: [] })

      expect(wrapper.find('[data-testid="session-payout__awards"]').exists()).toBe(false)
    })

    test('renders one card per award with its spoken amount', () => {
      const wrapper = mountStack()

      const base = testidEl(wrapper, 'session-payout__award-base')
      expect(testidEl(wrapper, CARD_TESTID.base).attributes('aria-label')).toBe(
        'Paperclips Earned: 3'
      )
      expect(testidEl(base, 'payout-card-paperclips__amount').text()).toBe('3')
      expect(testidEl(wrapper, CARD_TESTID.bonus).attributes('aria-label')).toBe(
        'Difficulty Bonus: level 2'
      )
    })

    test('the paperclips label carries the award amount', () => {
      const wrapper = mountStack({ awards: [{ ...BASE, amount: 12 }] })

      expect(testidEl(wrapper, CARD_TESTID.base).attributes('aria-label')).toBe(
        'Paperclips Earned: 12'
      )
    })

    test.each([
      [0, 1],
      [-4, 1],
      [1, 1],
      [2, 2],
      [2.4, 2],
      [3, 3],
      [7, 3]
    ])('the bonus label for award %s names level %s', (amount, level) => {
      const wrapper = mountStack({ awards: [{ ...BONUS, amount }] })

      expect(testidEl(wrapper, CARD_TESTID.bonus).attributes('aria-label')).toBe(
        `Difficulty Bonus: level ${level}`
      )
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

  describe('mount', () => {
    test('lowers the stack on mount while not dealt', () => {
      const wrapper = mountStack({ is_dealt: false })

      expect(lowerStack).toHaveBeenCalledWith(testidEl(wrapper, 'session-payout__awards').element)
    })

    test('does not lower the stack when it mounts already dealt', () => {
      mountStack({ is_dealt: true })

      expect(lowerStack).not.toHaveBeenCalled()
    })
  })
})
