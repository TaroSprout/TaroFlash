import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { enableAutoUnmount } from '@vue/test-utils'
import { spyAnimation } from '@tests/helpers/motion-animation'
import { dealRows, hideRows } from '@/utils/animations/payout-rows'
import { PayoutAwardRows } from '@tests/support/views/study-session/sections/session-payout/payout-award-rows/payout-award-rows.js'

vi.mock('@/utils/animations/payout-rows', () => ({
  dealRows: vi.fn(),
  hideRows: vi.fn(),
  restRows: vi.fn()
}))

const LADDER_AWARD = { key: 'study.score_ladder', amount: 12, params: { percent: 110 } }

function mountRows(props = {}) {
  return PayoutAwardRows.mount({ props: { awards: [LADDER_AWARD], is_dealt: true, ...props } })
}

enableAutoUnmount(afterEach)

describe('PayoutAwardRows', () => {
  beforeEach(() => {
    vi.mocked(dealRows).mockReset().mockImplementation(spyAnimation)
    vi.mocked(hideRows).mockReset()
  })

  test('shows one row per award, keyed by its reward', () => {
    const wrapper = mountRows()

    expect(wrapper.keys).toEqual(['study.score_ladder'])
  })

  test('labels the ladder row with the percent of the target it hit', () => {
    const wrapper = mountRows()

    expect(wrapper.label_of(0).text()).toBe('Hit 110% of the Target')
  })

  test('shows the award amount in blue paperclips', () => {
    const wrapper = mountRows()

    const paperclips = wrapper.paperclips_of(0)
    expect(paperclips.amount.text()).toBe('12')
    expect(paperclips.attr('data-palette')).toBe('blue')
  })

  test('labels the clear row Round Cleared, ahead of the ladder row', () => {
    const cleared = { key: 'study.round_cleared', amount: 10, params: {} }
    const wrapper = mountRows({ awards: [cleared, LADDER_AWARD] })

    expect(wrapper.keys).toEqual(['study.round_cleared', 'study.score_ladder'])
    expect(wrapper.label_of(0).text()).toBe('Round Cleared')
    expect(wrapper.label_of(1).text()).toBe('Hit 110% of the Target')
  })

  test('shows no rows without awards', () => {
    const wrapper = mountRows({ awards: [] })

    expect(wrapper.rows).toEqual([])
  })

  test('hides the rows on mount while the deal is pending', () => {
    const wrapper = mountRows({ is_dealt: false })

    expect(hideRows).toHaveBeenCalledWith(wrapper.row_elements)
  })

  test('leaves the rows alone on mount once dealt', () => {
    mountRows()

    expect(hideRows).not.toHaveBeenCalled()
  })
})
