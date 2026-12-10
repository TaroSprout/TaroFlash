import '@/styles/main.css'

import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { presentationOf } from '@/components/items'
import { SessionHeaderScore } from '@tests/support/views/study-session/sections/session-header-score/session-header-score.js'
import { mockSessionContext, sessionDispatch } from '@tests/helpers/study-session-context-mock'
import { motionStoreStub } from '@tests/fixtures/motion'

const { motion } = vi.hoisted(() => ({ motion: { quiet: false } }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn(), emitHoverSfx: vi.fn() }))

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

const mounted = []

beforeEach(() => {
  motion.quiet = false
  sessionDispatch.mockClear()
})

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
})

function beat(shown = {}, overrides = {}) {
  return { beat: 'rest', card_id: null, shown: { points: 0, fortune: 1, ...shown }, ...overrides }
}

function mountScore({
  score_beat = beat(),
  session_loadout = [],
  arrival_preview = null,
  session_score = null
} = {}) {
  const handles = { registerScoreHeader: vi.fn(), unregisterScoreHeader: vi.fn() }

  mockSessionContext({
    view: { score_beat, session_loadout, arrival_preview, session_score },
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
      score_beat: beat({ points: 3 }, { beat: 'bank' }),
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

  test('shows one card per loadout key, in slot order, with its presentation', () => {
    const session_loadout = ['beginners_luck', 'steady_hand']
    const { wrapper } = mountScore({ session_loadout })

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
    const { wrapper } = mountScore()

    expect(wrapper.loadout.exists()).toBe(false)
  })

  test("labels each slot's hidden floater with the Fortune it raises", () => {
    const { wrapper } = mountScore({
      session_loadout: ['beginners_luck', 'steady_hand'],
      arrival_preview: { card_id: 1, points: 4, firings: [{ key: 'steady_hand', fortune: 0.1 }] }
    })
    const [quiet, firing] = wrapper.loadout_floaters

    expect(wrapper.loadout_floaters).toHaveLength(2)
    expect(firing.text()).toBe('+0.1')
    expect(firing.attributes('aria-hidden')).toBe('true')
    expect(wrapper.loadout_floater_mark(1).exists()).toBe(true)
    expect(quiet.text()).toBe('+0')
  })
})

describe('the score header handle', () => {
  const SWEEP = { beat: 'sweep', card_id: 1, firings: [{ key: 'steady_hand', fortune: 0.1 }] }
  const BANK = { beat: 'bank', from: { points: 0, fortune: 1 }, to: { points: 3, fortune: 1.2 } }

  test('registers on mount and unregisters on unmount', () => {
    const { wrapper, handles, header } = mountScore()

    expect(handles.registerScoreHeader).toHaveBeenCalledOnce()

    mounted.pop()
    wrapper.unmount()

    expect(handles.unregisterScoreHeader).toHaveBeenCalledExactlyOnceWith(header())
  })

  test.each([
    ['sweep', SWEEP, 'score-swept'],
    ['bank', BANK, 'score-banked']
  ])('under quiet motion a %s completes at once', (_, play, type) => {
    motion.quiet = true
    const { header } = mountScore({ session_loadout: ['steady_hand'] })

    header().play(play)

    expect(dispatched()).toEqual([{ type }])
  })

  test('a sweep reports done once the loadout has swept', async () => {
    const { header } = mountScore({ session_loadout: ['beginners_luck', 'steady_hand'] })

    header().play(SWEEP)

    expect(dispatched()).toEqual([])
    await settle()
    expect(dispatched()).toEqual([{ type: 'score-swept' }])
  })

  test('a sweep with no loadout completes at once', () => {
    const { header } = mountScore()

    header().play(SWEEP)

    expect(dispatched()).toEqual([{ type: 'score-swept' }])
  })

  test('a bank counts the points up, then reports done', async () => {
    const { wrapper, header } = mountScore({ session_score: { points: 3, fortune: 1.2 } })

    header().play(BANK)
    await vi.waitFor(() => expect(wrapper.points.text()).toBe('3'), { timeout: 1500 })
    await vi.waitFor(() => expect(wrapper.fortune.text()).toBe('1.2'), { timeout: 1500 })
    await settle()

    expect(dispatched()).toEqual([{ type: 'score-banked' }])
  })

  test('a new play cuts the one in flight, reporting only the new one', async () => {
    const { header } = mountScore({ session_loadout: ['steady_hand'] })

    header().play(BANK)
    header().play(SWEEP)
    await settle()
    await flushPromises()

    expect(dispatched()).toEqual([{ type: 'score-swept' }])
  })
})
