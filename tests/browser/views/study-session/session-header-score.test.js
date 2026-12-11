import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { SessionHeaderScore } from '@tests/support/views/study-session/sections/session-header-score/session-header-score.js'
import { mockSessionContext, sessionDispatch } from '@tests/helpers/study-session-context-mock'
import { motionStoreStub } from '@tests/fixtures/motion'

const { motion } = vi.hoisted(() => ({ motion: { quiet: false } }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const { emitSfx } = vi.hoisted(() => ({ emitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({ emitSfx, emitHoverSfx: vi.fn() }))

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const mounted = []

beforeEach(() => {
  motion.quiet = false
  sessionDispatch.mockClear()
  emitSfx.mockClear()
})

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

function beat(shown = {}, overrides = {}) {
  return { bank: 'still', shown: { points: 0, fortune: 1, ...shown }, arrival: null, ...overrides }
}

function mountScore({
  score_beat = beat(),
  round_target = 1200,
  session_score = null,
  fired_slots = []
} = {}) {
  const handles = {
    registerScoreHeader: vi.fn(),
    unregisterScoreHeader: vi.fn(),
    fireLoadout: vi.fn(() => fired_slots)
  }

  mockSessionContext({
    view: { score_beat, round_target, session_score },
    handles
  })

  const wrapper = SessionHeaderScore.mount({ attachTo: document.body })
  mounted.push(wrapper)

  return { wrapper, handles, header: () => handles.registerScoreHeader.mock.calls[0][0] }
}

function dispatched() {
  return sessionDispatch.mock.calls.map(([input]) => input)
}

async function settle(ms = 1500) {
  await vi.waitFor(() => expect(dispatched().length).toBeGreaterThan(0), { timeout: ms })
}

describe('SessionHeaderScore', () => {
  test('reads 0 × 1 on a fresh score', () => {
    const { wrapper } = mountScore()

    expect(wrapper.points.text()).toBe('0')
    expect(wrapper.times.text()).toBe('×')
    expect(wrapper.fortune.text()).toBe('1')
  })

  test('hides the visual × from screen readers and reads "times" instead', () => {
    const { wrapper } = mountScore()

    expect(wrapper.times.attributes('aria-hidden')).toBe('true')
    expect(wrapper.times_sr.text()).toBe('times')
    expect(wrapper.times_sr.classes()).toContain('sr-only')
  })

  test('shows the score the beat holds, not the record ahead of it', () => {
    const { wrapper } = mountScore({
      score_beat: beat({ points: 3 }, { bank: 'counting' }),
      session_score: { points: 9, fortune: 1.4 }
    })

    expect(wrapper.points.text()).toBe('3')
    expect(wrapper.fortune.text()).toBe('1')
  })

  test('floors fractional points', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 12.9 }) })

    expect(wrapper.points.text()).toBe('12')
  })

  test.each([
    [1.5, '1.5'],
    [1.25, '1.3'],
    [1, '1']
  ])('shows a fortune of %s as %s', (fortune, label) => {
    const { wrapper } = mountScore({ score_beat: beat({ fortune }) })

    expect(wrapper.fortune.text()).toBe(label)
  })

  test('paints the fortune pill in the purple palette', () => {
    const { wrapper } = mountScore()

    expect(wrapper.fortune.attributes('data-palette')).toBe('purple')
  })

  test('fills the target track with the score so far against the round target', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 340, fortune: 1.5 }) })

    expect(wrapper.fill.attributes('style')).toContain('width: 42.5%')
    expect(wrapper.track.attributes('role')).toBe('progressbar')
    expect(wrapper.track.attributes('aria-valuenow')).toBe('510')
    expect(wrapper.track.attributes('aria-valuemax')).toBe('1200')
  })

  test('labels the track with the target it climbs toward', () => {
    const { wrapper } = mountScore()

    expect(wrapper.target_label.text()).toBe('1,200')
    expect(wrapper.track.attributes('aria-label')).toBe('Score toward 1,200')
  })

  test('caps the fill once the score passes the target', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 2000, fortune: 1 }) })

    expect(wrapper.fill.attributes('style')).toContain('width: 100%')
    expect(wrapper.track.attributes('aria-valuenow')).toBe('1200')
  })

  test('paints the fill in the purple palette', () => {
    const { wrapper } = mountScore()

    expect(wrapper.fill.attributes('data-palette')).toBe('purple')
  })

  test('shows the target number, not the award, below the target', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 1199, fortune: 1 }) })

    expect(wrapper.target_label.text()).toBe('1,200')
    expect(wrapper.target_icon.exists()).toBe(false)
  })

  test('swaps the target number for the award once the score reaches it', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 1000, fortune: 1.2 }) })

    expect(wrapper.target_icon.exists()).toBe(true)
    expect(wrapper.target_label.text()).not.toContain('1,200')
    expect(wrapper.target_label.attributes('aria-hidden')).toBe('true')
  })

  test('gives the award a visible size once the target is reached', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 2000, fortune: 1 }) })
    const { width, height } = wrapper.target_icon.element.getBoundingClientRect()

    expect(width).toBeGreaterThan(0)
    expect(height).toBeGreaterThan(0)
  })

  test('paints the award purple', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 2000, fortune: 1 }) })

    expect(wrapper.target_icon.attributes('data-palette')).toBe('purple')
  })

  test('shows no burst on a score that was already past the target', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 2000, fortune: 1 }) })

    expect(wrapper.burst.exists()).toBe(false)
  })

  test('keeps the bar purple once the target is reached', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 2000, fortune: 1 }) })

    expect(wrapper.fill.attributes('data-palette')).toBe('purple')
  })

  test('labels the track as reached once the score reaches the target', () => {
    const { wrapper } = mountScore({ score_beat: beat({ points: 1200, fortune: 1 }) })

    expect(wrapper.track.attributes('aria-label')).toBe('Target reached: 1,200')
  })

  test('shows no target track without a round target', () => {
    const { wrapper } = mountScore({ round_target: null })

    expect(wrapper.target.exists()).toBe(false)
  })
})

describe('the score header handle', () => {
  const BANK = {
    beat: 'bank',
    from: { points: 0, fortune: 1 },
    to: { points: 3, fortune: 1.2 },
    firings: [],
    crosses_target: false
  }

  test('registers on mount and unregisters on unmount', () => {
    const { wrapper, handles, header } = mountScore()

    expect(handles.registerScoreHeader).toHaveBeenCalledOnce()

    mounted.pop()
    wrapper.unmount()

    expect(handles.unregisterScoreHeader).toHaveBeenCalledExactlyOnceWith(header())
  })

  test('under quiet motion a bank completes at once', () => {
    motion.quiet = true
    const { header } = mountScore()

    header().play(BANK)

    expect(dispatched()).toEqual([{ type: 'score-banked' }])
  })

  test('a bank counts the points up, then reports done', async () => {
    const { wrapper, header } = mountScore({ session_score: { points: 3, fortune: 1.2 } })

    header().play(BANK)
    await vi.waitFor(() => expect(wrapper.points.text()).toBe('3'), { timeout: 1500 })
    await vi.waitFor(() => expect(wrapper.fortune.text()).toBe('1.2'), { timeout: 1500 })
    await settle()

    expect(dispatched()).toEqual([{ type: 'score-banked' }])
  })

  test('a new bank cuts the one in flight, reporting only once', async () => {
    const { header } = mountScore({ session_score: { points: 3, fortune: 1.2 } })

    header().play(BANK)
    header().play(BANK)
    await settle()
    await flushPromises()

    expect(dispatched()).toEqual([{ type: 'score-banked' }])
  })

  describe('when the bank crosses the round target', () => {
    const CROSSING = { ...BANK, to: { points: 10, fortune: 1 }, crosses_target: true }

    function sounds() {
      return emitSfx.mock.calls.map(([role]) => role)
    }

    test('chimes once as the count reaches the target, then reports done', async () => {
      const { wrapper, header } = mountScore({ round_target: 5 })

      header().play(CROSSING)
      await vi.waitFor(() => expect(sounds()).toContain('session.target-reached'), {
        timeout: 1500
      })

      expect(Number(wrapper.points.text())).toBeGreaterThanOrEqual(5)

      await settle(2500)

      expect(sounds().filter((role) => role === 'session.target-reached')).toHaveLength(1)
      expect(dispatched()).toEqual([{ type: 'score-banked' }])
    })

    test('holds the completion until the celebration ends', async () => {
      const { header } = mountScore({ round_target: 10 })

      header().play(CROSSING)
      await vi.waitFor(() => expect(sounds()).toContain('session.target-reached'), {
        timeout: 1500
      })

      expect(dispatched()).toEqual([])

      await settle(2500)
    })

    test('bursts on the award as the count reaches the target', async () => {
      const { wrapper, header } = mountScore({ round_target: 5 })

      header().play(CROSSING)
      await vi.waitFor(() => expect(wrapper.burst.exists()).toBe(true), { timeout: 1500 })

      expect(wrapper.burst.attributes('data-palette')).toBe('purple')

      await settle(2500)
    })

    test('a bank that does not cross plays no chime', async () => {
      const { header } = mountScore({ round_target: 5 })

      header().play({ ...CROSSING, crosses_target: false })
      await settle(2500)

      expect(sounds()).not.toContain('session.target-reached')
    })

    test('under quiet motion still chimes and completes at once', () => {
      motion.quiet = true
      const { header } = mountScore({ round_target: 5 })

      header().play(CROSSING)

      expect(sounds()).toEqual(['session.target-reached'])
      expect(dispatched()).toEqual([{ type: 'score-banked' }])
    })
  })

  describe('when a fail pays a power-up', () => {
    const CONSOLATION = { key: 'consolation', fortune: 0, points: 2 }
    const PAID = { ...BANK, to: { points: 2, fortune: 1 }, firings: [CONSOLATION] }

    function firedSlot() {
      const card = document.createElement('div')
      const floater = document.createElement('span')

      document.body.append(card, floater)

      return { card, floater, fires: true, firing: 0, points: 2 }
    }

    test("fires the loadout with the bank's firings", () => {
      const { handles, header } = mountScore()

      header().play(PAID)

      expect(handles.fireLoadout).toHaveBeenCalledExactlyOnceWith([CONSOLATION])
    })

    test('pops the paying slot and floats its points before the header counts them', async () => {
      const slot = firedSlot()
      const { wrapper, header } = mountScore({ fired_slots: [slot] })

      header().play(PAID)
      await vi.waitFor(() => expect(slot.card.style.transform).not.toBe(''), { timeout: 500 })

      expect(wrapper.points.text()).toBe('0')

      await vi.waitFor(() => expect(Number(slot.floater.style.opacity)).toBeGreaterThan(0), {
        timeout: 500
      })
      await settle(2000)

      const sounds = emitSfx.mock.calls.map(([role]) => role)

      expect(sounds).toEqual(['payout.deal-1', 'gesture.tick', 'gesture.tick'])
      expect(dispatched()).toEqual([{ type: 'score-banked' }])
    })

    test('under quiet motion leaves the loadout still', () => {
      motion.quiet = true
      const { handles, header } = mountScore()

      header().play(PAID)

      expect(handles.fireLoadout).not.toHaveBeenCalled()
      expect(dispatched()).toEqual([{ type: 'score-banked' }])
    })
  })
})
