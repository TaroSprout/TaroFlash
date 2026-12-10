import { describe, test, expect, afterEach } from 'vite-plus/test'
import { StudyCardScore } from '@tests/support/views/study-session/sections/study-card-score/study-card-score.js'

const mounted = []

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

function mountLabel({ shown = { points: 40, fortune: 0.2 }, visible = true } = {}) {
  const wrapper = StudyCardScore.mount({ props: { shown, visible } })
  mounted.push(wrapper)

  return wrapper
}

describe('StudyCardScore', () => {
  test('reads the points and Fortune the card is worth', () => {
    const wrapper = mountLabel()

    expect(wrapper.points.text()).toBe('+40')
    expect(wrapper.fortune.text()).toBe('+0.2')
  })

  test('floors the points and keeps one decimal of Fortune', () => {
    const wrapper = mountLabel({ shown: { points: 12.9, fortune: 0 } })

    expect(wrapper.points.text()).toBe('+12')
    expect(wrapper.fortune.text()).toBe('+0.0')
  })

  test('paints the Fortune as purple ink, not a pill', () => {
    const wrapper = mountLabel()

    expect(wrapper.fortune.attributes('data-palette')).toBe('purple')
    expect(wrapper.fortune.attributes('data-variant')).toBe('ink')
  })

  test('hides the visual figures from screen readers and reads one sentence instead', () => {
    const wrapper = mountLabel()

    expect(wrapper.points.attributes('aria-hidden')).toBe('true')
    expect(wrapper.fortune.attributes('aria-hidden')).toBe('true')
    expect(wrapper.sr.text()).toBe('Worth 40 points and 0.2 fortune')
    expect(wrapper.sr.classes()).toContain('sr-only')
  })

  test('stays in the page while hidden, so a sweep can still reach it', () => {
    const wrapper = mountLabel({ visible: false })

    expect(wrapper.exists).toBe(true)
    expect(wrapper.visible).toBe(false)
  })
})
