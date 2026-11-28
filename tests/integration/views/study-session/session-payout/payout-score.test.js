import { describe, test, expect, vi } from 'vite-plus/test'
import { mountFactory } from '@tests/helpers/mount'
import PayoutScore from '@/views/study-session/session-payout/payout-score.vue'

vi.mock('vue-i18n', async (importOriginal) => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { ...(await importOriginal()), useI18n: () => ({ t: echoT }) }
})

const SEGMENTS = [
  { key: 'again', rating: 1, count: 2 },
  { key: 'hard', rating: 2, count: 0 },
  { key: 'good', rating: 3, count: 5 },
  { key: 'easy', rating: 4, count: 1 }
]

const mountScore = mountFactory(PayoutScore, {
  segments: SEGMENTS,
  correct: 6,
  total: 8,
  new_count: 3,
  stage: 'score'
})

describe('payout-score', () => {
  test('shows the number of correct cards', () => {
    const wrapper = mountScore({ correct: 6 })

    expect(wrapper.find('[data-testid="session-payout__passed"]').text()).toBe('6')
  })

  test('renders one bar segment per rating, sized by its count and tagged with its rating', () => {
    const wrapper = mountScore()

    SEGMENTS.forEach((segment) => {
      const bar = wrapper.find(`[data-testid="session-payout__bar-${segment.key}"]`)
      expect(bar.attributes('data-rating')).toBe(segment.key)
      expect(bar.element.style.flexGrow).toBe(String(segment.count))
    })
  })

  test('renders one legend entry per rating with its count', () => {
    const wrapper = mountScore()

    expect(wrapper.find('[data-testid="session-payout__legend-again"]').text()).toBe(
      'session-payout.legend.again 2'
    )
    expect(wrapper.find('[data-testid="session-payout__legend-hard"]').text()).toBe(
      'session-payout.legend.hard 0'
    )
    expect(wrapper.find('[data-testid="session-payout__legend-good"]').text()).toBe(
      'session-payout.legend.good 5'
    )
    expect(wrapper.find('[data-testid="session-payout__legend-easy"]').text()).toBe(
      'session-payout.legend.easy 1'
    )
  })

  test('the stats button shows the correct, total, and new counts', () => {
    const wrapper = mountScore({ correct: 6, total: 8, new_count: 3 })

    expect(wrapper.find('[data-testid="session-payout__stats-button"]').text()).toContain(
      'session-payout.stats-button:{"correct":6,"total":8,"new":3}'
    )
  })

  test('the heading and legend show on the score stage', () => {
    const wrapper = mountScore({ stage: 'score' })

    expect(wrapper.find('[data-testid="session-payout__score-heading"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="session-payout__legend"]').exists()).toBe(true)
  })

  test.each(['deal', 'rest', 'cash'])(
    'the heading and legend are gone on the %s stage while the stats button and bar stay',
    (stage) => {
      const wrapper = mountScore({ stage })

      expect(wrapper.find('[data-testid="session-payout__score-heading"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="session-payout__legend"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="session-payout__stats-button"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="session-payout__bar"]').exists()).toBe(true)
    }
  )

  test('pressing the stats button emits open-stats', async () => {
    const wrapper = mountScore()

    await wrapper.find('[data-testid="session-payout__stats-button"]').trigger('click')

    expect(wrapper.emitted('open-stats')).toHaveLength(1)
  })
})
