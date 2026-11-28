import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mountFactory } from '@tests/helpers/mount'
import { testidEl } from '@tests/helpers/testid-el'
import PayoutAwardStack from '@/views/study-session/session-payout/payout-award-stack.vue'
import { lowerStack } from '@/utils/animations/payout-awards'

vi.mock('vue-i18n', async (importOriginal) => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { ...(await importOriginal()), useI18n: () => ({ t: echoT }) }
})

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

function faceOf(wrapper, key) {
  return testidEl(testidEl(wrapper, `session-payout__award-${key}`), CARD_TESTID[key])
}

function isFront(wrapper, key) {
  return faceOf(wrapper, key).attributes('data-front')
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

    test('renders one card per award with its label and amount', () => {
      const wrapper = mountStack()

      const base = testidEl(wrapper, 'session-payout__award-base')
      expect(faceOf(wrapper, 'base').attributes('aria-label')).toBe(BASE.label_key)
      expect(testidEl(base, 'payout-card-paperclips__amount').text()).toBe('3')
      expect(faceOf(wrapper, 'bonus').attributes('aria-label')).toBe(BONUS.label_key)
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
