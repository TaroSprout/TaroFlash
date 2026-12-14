import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { nextTick } from 'vue'
import { outcomeOf } from '@/composables/study-session'
import { payoutResultOf } from '@/views/study-session/session-payout/payout'
import { testRound, testStanding } from '@tests/fixtures/study-session'
import { hideTrack } from '@/utils/animations/score-track'
import { PayoutScore } from '@tests/support/views/study-session/sections/session-payout/payout-score/payout-score.js'

vi.mock('@/utils/animations/score-track', async (importOriginal) => ({
  ...(await importOriginal()),
  hideTrack: vi.fn()
}))

function mountScore(score = { points: 800, fortune: 1.5 }, is_dealt = true) {
  const round = testRound({ score, target: 1000, ending: { played_out: false } })
  const outcome = outcomeOf({ session_id: 's1', round })
  const standing = testStanding({ score, target: 1000 })
  const props = { result: payoutResultOf(outcome, standing), is_dealt }

  return PayoutScore.mount({ props })
}

function labelsAt(width) {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('PayoutScore', () => {
  test('tallies the points times the fortune', () => {
    const wrapper = mountScore()

    expect(wrapper.tally.points.text()).toBe('800')
    expect(wrapper.tally.fortune.text()).toBe('1.5')
  })

  test('ends the track at the next rung past the score', () => {
    const wrapper = mountScore()

    expect(wrapper.track.bar.attributes('aria-valuemax')).toBe('1250')
  })

  test('ends the track at the score past the top rung, full, with no gap', () => {
    const wrapper = mountScore({ points: 1000, fortune: 1.8 })

    expect(wrapper.track.bar.attributes('aria-valuemax')).toBe('1800')
    expect(wrapper.track.fill_of('bonus').attributes('style')).toContain('width: 100%')
    expect(wrapper.track.fill_of('gap')).toBeUndefined()
  })

  test('stripes the gap from the score to the bar end', () => {
    const wrapper = mountScore({ points: 500, fortune: 1 })
    const gap = wrapper.track.fill_of('gap')

    expect(gap.classes()).not.toContain('bgx-diagonal-stripes')
    expect(wrapper.track.stripes.classes()).toContain('bgx-diagonal-stripes')
    expect(gap.attributes('style')).toContain('left: 50%')
    expect(gap.attributes('style')).toContain('width: 50%')
  })

  test('leaves the gap out of the filled value', () => {
    const wrapper = mountScore({ points: 500, fortune: 1 })

    expect(wrapper.track.fill_of('gap').exists()).toBe(true)
    expect(wrapper.track.bar.attributes('aria-valuenow')).toBe('500')
  })

  test('fills the points as the base and the fortune bonus after it', () => {
    const wrapper = mountScore()

    expect(wrapper.track.fill_of('base').attributes('style')).toContain('width: 64%')
    expect(wrapper.track.fill_of('bonus').attributes('style')).toContain('width: 96%')
    expect(wrapper.track.bar.attributes('aria-valuenow')).toBe('1200')
  })

  test('tallies a session with no outcome, with its fills empty and nothing marked', () => {
    const standing = testStanding({ score: { points: 900, fortune: 1.5 }, target: 1000 })
    const result = payoutResultOf(null, standing)
    const wrapper = PayoutScore.mount({ props: { result, is_dealt: true } })

    expect(wrapper.tally.points.text()).toBe('900')
    expect(wrapper.tally.fortune.text()).toBe('1.5')
    expect(wrapper.track.marks).toHaveLength(0)
    expect(wrapper.track.fill_of('base').attributes('style')).toContain('width: 0%')
    expect(wrapper.track.fill_of('bonus').attributes('style')).toContain('width: 0%')
    expect(wrapper.track.fill_of('gap')).toBeUndefined()
    expect(wrapper.track.bar.attributes('aria-valuenow')).toBe('0')
    expect(wrapper.track.bar.attributes('aria-valuemax')).toBe('0')
  })

  test('marks the target, the rung reached and the score', () => {
    const wrapper = mountScore()

    expect(wrapper.track.label_texts).toEqual(['1,000', '110%', '1,200'])
  })

  test('marks the score with the score number at its reach', () => {
    const wrapper = mountScore({ points: 801, fortune: 1.5 })
    const score = wrapper.track.marks.at(-1)

    expect(wrapper.track.label_texts.at(-1)).toBe('1,201')
    expect(score.attributes('style')).toContain('--mark-at: 1.2015')
  })

  test('badges the target with an award and the score with a star, the rung bare', () => {
    const wrapper = mountScore()
    const icons = wrapper.track.marks.map((mark) => {
      const icon = wrapper.track.icon_of(mark)

      return icon.exists() ? icon.attributes('alt') : null
    })

    expect(icons).toEqual(['award', null, 'star'])
  })

  test('marks no rung when the score lands on the target', () => {
    const wrapper = mountScore({ points: 1000, fortune: 1 })

    expect(wrapper.track.label_texts).toEqual(['1,000', '1,000'])
  })

  test('hides a rung label that collides with the score label, keeping its tick', async () => {
    labelsAt(100)
    const wrapper = mountScore()
    await nextTick()

    const [target, rung, score] = wrapper.track.labels
    expect(rung.classes()).toContain('opacity-0')
    expect(target.classes()).toContain('opacity-0')
    expect(score.classes()).not.toContain('opacity-0')
    expect(wrapper.track.marks).toHaveLength(3)
  })

  test('shows every label when none collide', () => {
    const wrapper = mountScore()

    for (const label of wrapper.track.labels) expect(label.classes()).not.toContain('opacity-0')
  })

  test('leaves colliding labels shown while the deal is pending', async () => {
    labelsAt(100)
    const wrapper = mountScore(undefined, false)
    await nextTick()

    for (const label of wrapper.track.labels) expect(label.classes()).not.toContain('opacity-0')
  })

  test('hides the bar fills and marks on mount while the deal is pending', () => {
    vi.mocked(hideTrack).mockClear()
    const wrapper = mountScore(undefined, false)

    const fills = wrapper.track.fills.map((fill) => fill.element).reverse()
    const marks = wrapper.track.marks.map((mark) => mark.element)
    const windowed = [wrapper.track.rail.element, wrapper.track.el('marks').element]
    expect(hideTrack).toHaveBeenCalledWith(fills, marks, {
      windowed,
      span: 1.25,
      start: { from: 0, to: 1 },
      end: { from: 0, to: 1.25 }
    })
  })

  test('leaves the bar alone on mount once dealt', () => {
    vi.mocked(hideTrack).mockClear()
    mountScore()

    expect(hideTrack).not.toHaveBeenCalled()
  })

  test('sets the fills straight, without the eased width transition', () => {
    const wrapper = mountScore()

    expect(wrapper.track.fill_of('base').classes()).not.toContain('transition-[width]')
  })
})
