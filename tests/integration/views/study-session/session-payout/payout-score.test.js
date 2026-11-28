import { describe, test, expect, vi } from 'vite-plus/test'
import { mountFactory } from '@tests/helpers/mount'
import PayoutScore from '@/views/study-session/session-payout/payout-score.vue'

vi.mock('vue-i18n', async (importOriginal) => {
  const { echoT } = await import('@tests/helpers/echo-t')
  return { ...(await importOriginal()), useI18n: () => ({ t: echoT }) }
})

const SEGMENTS = [
  { key: 'again', palette: 'red', rating: 1, count: 2 },
  { key: 'hard', palette: 'orange', rating: 2, count: 0 },
  { key: 'good', palette: 'green', rating: 3, count: 5 },
  { key: 'easy', palette: 'blue', rating: 4, count: 1 }
]

const mountScore = mountFactory(PayoutScore, {
  segments: SEGMENTS,
  correct: 6,
  total: 8,
  new_count: 3
})

describe('payout-score', () => {
  test('shows the number of correct cards', () => {
    const wrapper = mountScore({ correct: 6 })

    expect(wrapper.find('[data-testid="session-payout__passed"]').text()).toBe('6')
  })

  test('renders one bar segment per rating, sized by its count and tagged with its palette', () => {
    const wrapper = mountScore()

    SEGMENTS.forEach((segment) => {
      const bar = wrapper.find(`[data-testid="session-payout__bar-${segment.key}"]`)
      expect(bar.attributes('data-palette')).toBe(segment.palette)
      expect(bar.element.style.flexGrow).toBe(String(segment.count))
    })
  })

  test('renders one legend entry per rating with its count', () => {
    const wrapper = mountScore()

    expect(wrapper.find('[data-testid="session-payout__legend-again"]').text()).toBe(
      'study.flashcard.rating.fail-button 2'
    )
    expect(wrapper.find('[data-testid="session-payout__legend-hard"]').text()).toBe(
      'study.flashcard.rating.hard-button 0'
    )
    expect(wrapper.find('[data-testid="session-payout__legend-good"]').text()).toBe(
      'study.flashcard.rating.good-button 5'
    )
    expect(wrapper.find('[data-testid="session-payout__legend-easy"]').text()).toBe(
      'study.flashcard.rating.easy-button 1'
    )
  })

  test('the stats button shows the correct, total, and new counts', () => {
    const wrapper = mountScore({ correct: 6, total: 8, new_count: 3 })

    expect(wrapper.find('[data-testid="session-payout__stats-button"]').text()).toBe(
      'session-payout.stats-button:{"correct":6,"total":8,"new":3}'
    )
  })

  test('pressing the stats button emits open-stats', async () => {
    const wrapper = mountScore()

    await wrapper.find('[data-testid="session-payout__stats-button"]').trigger('click')

    expect(wrapper.emitted('open-stats')).toHaveLength(1)
  })
})
