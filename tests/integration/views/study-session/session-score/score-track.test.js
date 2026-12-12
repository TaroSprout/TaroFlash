import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { nextTick } from 'vue'
import { ScoreTrack } from '@tests/support/views/study-session/sections/session-score/score-track/score-track.js'

function mountTrack(props = {}) {
  return ScoreTrack.mount({ props: { target: 1000, fills: [], ...props } })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ScoreTrack', () => {
  test('is a progressbar labelled with the target it climbs toward', () => {
    const wrapper = mountTrack()

    expect(wrapper.bar.attributes('role')).toBe('progressbar')
    expect(wrapper.bar.attributes('aria-label')).toBe('Score toward 1,000')
    expect(wrapper.bar.attributes('aria-valuemax')).toBe('1000')
  })

  test('takes a caller label for the progressbar over the target default', () => {
    const wrapper = mountTrack({ label: 'Target reached: 1,000' })

    expect(wrapper.bar.attributes('aria-label')).toBe('Target reached: 1,000')
  })

  test('fills one tone as a share of the target', () => {
    const wrapper = mountTrack({ fills: [{ value: 250, tone: 'base' }] })

    expect(wrapper.fill_of('base').attributes('style')).toContain('width: 25%')
    expect(wrapper.bar.attributes('aria-valuenow')).toBe('250')
  })

  test('stacks the bonus after the base', () => {
    const wrapper = mountTrack({
      fills: [
        { value: 400, tone: 'base' },
        { value: 200, tone: 'bonus' }
      ]
    })

    expect(wrapper.fill_of('base').attributes('style')).toContain('width: 40%')
    expect(wrapper.fill_of('bonus').attributes('style')).toContain('width: 60%')
    expect(wrapper.bar.attributes('aria-valuenow')).toBe('600')
  })

  test('clamps the fills to the track max', () => {
    const wrapper = mountTrack({
      fills: [
        { value: 800, tone: 'base' },
        { value: 900, tone: 'bonus' }
      ]
    })

    expect(wrapper.fill_of('bonus').attributes('style')).toContain('width: 100%')
    expect(wrapper.bar.attributes('aria-valuenow')).toBe('1000')
  })

  test('a span past one stretches the max beyond the target', () => {
    const wrapper = mountTrack({ span: 1.5, fills: [{ value: 750, tone: 'base' }] })

    expect(wrapper.bar.attributes('aria-valuemax')).toBe('1500')
    expect(wrapper.fill_of('base').attributes('style')).toContain('width: 50%')
  })

  test('places each mark at its share of the span', () => {
    const wrapper = mountTrack({
      span: 2,
      marks: [
        { at: 1, label: '1,000', rank: 1, is_milestone: true },
        { at: 1.5, label: '150%', rank: 2, is_milestone: true }
      ]
    })

    expect(wrapper.label_texts).toEqual(['1,000', '150%'])
    expect(wrapper.marks[0].attributes('style')).toContain('--mark-at: 1')
    expect(wrapper.marks[1].attributes('style')).toContain('--mark-at: 1.5')
  })

  test('shows the whole span by default, the fills filling the frame', () => {
    const wrapper = mountTrack({ span: 2 })
    const style = wrapper.frame.attributes('style')

    expect(style).toContain('--track-from: 0')
    expect(style).toContain('--track-to: 2')
    expect(style).toContain('--track-span: 2')
  })

  test('puts every fill on the rail so they scale with the window', () => {
    const wrapper = mountTrack({ fills: [{ value: 250, tone: 'base' }] })

    expect(wrapper.rail.element.contains(wrapper.fill_of('base').element)).toBe(true)
  })

  test('crops the left of the window when the tail labels crowd', async () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(40)
    const wrapper = mountTrack({
      span: 1.25,
      marks: [
        { at: 1, label: '1,000', rank: 1, is_milestone: true },
        { at: 1.1, label: '110%', rank: 2, is_milestone: true }
      ]
    })
    await nextTick()

    const style = wrapper.frame.attributes('style')
    expect(style).not.toContain('--track-from: 0;')
    expect(style).toContain('--track-to: 1.25')
  })

  test('badges a label with its icon, ahead of the text', () => {
    const wrapper = mountTrack({
      marks: [{ at: 1, label: '1,000', rank: 1, is_milestone: true, icon: 'award' }]
    })
    const [mark] = wrapper.marks

    expect(wrapper.icon_of(mark).attributes('alt')).toBe('award')
    expect(wrapper.label_texts).toEqual(['1,000'])
  })

  test('leaves a label without an icon bare', () => {
    const wrapper = mountTrack({
      marks: [{ at: 1, label: '1,000', rank: 1, is_milestone: true }]
    })
    const [mark] = wrapper.marks

    expect(wrapper.icon_of(mark).exists()).toBe(false)
  })

  test('shows no marks by default', () => {
    const wrapper = mountTrack()

    expect(wrapper.marks).toEqual([])
  })

  test('eases its fills to a new width by default', () => {
    const wrapper = mountTrack({ fills: [{ value: 250, tone: 'base' }] })

    expect(wrapper.fill_of('base').classes()).toContain('transition-[width]')
  })

  test('sets its fills straight when not eased', () => {
    const wrapper = mountTrack({ eased: false, fills: [{ value: 250, tone: 'base' }] })

    expect(wrapper.fill_of('base').classes()).not.toContain('transition-[width]')
  })
})
