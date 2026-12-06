import '@/styles/main.css'

import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { presentationOf } from '@/components/items'
import { SessionHeaderScore } from '@tests/support/views/study-session/sections/session-header-score/session-header-score.js'
import { mockSessionContext } from '@tests/helpers/study-session-context-mock'

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const mounted = []

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

function score(overrides = {}) {
  return { points: 0, fortune: 1, scored: [], firings: [], ...overrides }
}

function mountScore({ session_score = score(), session_loadout = [] } = {}) {
  mockSessionContext({ view: { session_score, session_loadout } })

  const wrapper = SessionHeaderScore.mount({ attachTo: document.body })
  mounted.push(wrapper)
  return wrapper
}

describe('SessionHeaderScore', () => {
  test('reads 0 × 1 on a fresh score', () => {
    const wrapper = mountScore()

    expect(wrapper.points.text()).toBe('0')
    expect(wrapper.times.text()).toBe('×')
    expect(wrapper.fortune.text()).toBe('1')
  })

  test('reads 0 × 1 before the session has a score', () => {
    const wrapper = mountScore({ session_score: null })

    expect(wrapper.points.text()).toBe('0')
    expect(wrapper.fortune.text()).toBe('1')
  })

  test('hides the visual × from screen readers and reads "times" instead', () => {
    const wrapper = mountScore()

    expect(wrapper.times.attributes('aria-hidden')).toBe('true')
    expect(wrapper.times_sr.text()).toBe('times')
    expect(wrapper.times_sr.classes()).toContain('sr-only')
  })

  test('floors fractional points', () => {
    const wrapper = mountScore({ session_score: score({ points: 12.9 }) })
    expect(wrapper.points.text()).toBe('12')
  })

  test.each([
    [1.5, '1.5'],
    [1.25, '1.3'],
    [1, '1']
  ])('shows a fortune of %s as %s', (fortune, label) => {
    const wrapper = mountScore({ session_score: score({ fortune }) })
    expect(wrapper.fortune.text()).toBe(label)
  })

  test('paints the fortune pill in the purple palette', () => {
    const wrapper = mountScore()
    expect(wrapper.fortune.attributes('data-palette')).toBe('purple')
  })

  test('shows one card per loadout key, in slot order, with its presentation', () => {
    const session_loadout = ['beginners_luck', 'steady_hand']
    const wrapper = mountScore({ session_loadout })

    expect(wrapper.loadout_cards.map((card) => card.attributes('data-key'))).toEqual(
      session_loadout
    )

    session_loadout.forEach((key, index) => {
      const { palette, division } = presentationOf(key)
      const card = wrapper.loadout_card(index)

      expect(card.attr('data-ink')).toBe(palette)
      expect(card.attr('data-division')).toBe(division)
    })
  })

  test('shows no loadout row when nothing is equipped', () => {
    const wrapper = mountScore()
    expect(wrapper.loadout.exists()).toBe(false)
  })
})
