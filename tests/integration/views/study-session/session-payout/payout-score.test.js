import { describe, test, expect } from 'vite-plus/test'
import { PayoutScore } from '@tests/support/views/study-session/sections/session-payout/payout-score/payout-score.js'

function mountScore(result = {}) {
  return PayoutScore.mount({
    props: { result: { points: 800, fortune: 1.5, target: 1000, ...result } }
  })
}

describe('PayoutScore', () => {
  test('tallies the points times the fortune', () => {
    const wrapper = mountScore()

    expect(wrapper.tally.points.text()).toBe('800')
    expect(wrapper.tally.fortune.text()).toBe('1.5')
  })

  test('spans the track to the top of the ladder', () => {
    const wrapper = mountScore()

    expect(wrapper.track.bar.attributes('aria-valuemax')).toBe('1500')
  })

  test('fills the points as the base and the fortune bonus after it', () => {
    const wrapper = mountScore()

    expect(wrapper.track.fill_of('base').attributes('style')).toContain('width: 53.')
    expect(wrapper.track.fill_of('bonus').attributes('style')).toContain('width: 80%')
    expect(wrapper.track.bar.attributes('aria-valuenow')).toBe('1200')
  })

  test('marks the target and the rung reached', () => {
    const wrapper = mountScore()

    expect(wrapper.track.marks.map((mark) => mark.text())).toEqual(['1,000', '110%'])
  })

  test('marks only the target when the score lands on it', () => {
    const wrapper = mountScore({ points: 1000, fortune: 1 })

    expect(wrapper.track.marks.map((mark) => mark.text())).toEqual(['1,000'])
  })
})
