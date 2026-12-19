import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import { useCardScoreMotion } from '@/views/study-session/composables/use-card-score-motion'
import {
  mockSessionContext,
  sessionDispatch,
  useStudySessionContext
} from '@tests/helpers/study-session-context-mock'
import { withSetup } from '@tests/helpers/mount-composable'
import { testPreview } from '@tests/fixtures/study-session'
import { motionStoreStub } from '@tests/fixtures/motion'
import { firstArgs } from '@tests/helpers/spies.js'

const { motion, sweeps, emitSfx } = vi.hoisted(() => ({
  motion: { quiet: false },
  sweeps: [],
  emitSfx: vi.fn()
}))

vi.mock(
  '@/views/study-session/composables/study-session-context',
  () => import('@tests/helpers/study-session-context-mock')
)

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

vi.mock('@/sfx/bus', () => ({ emitSfx }))

vi.mock('@/utils/animations/card-score', async (importOriginal) => {
  const { gsap } = await import('gsap')
  const actual = await importOriginal()

  return {
    ...actual,
    sweepCardScore: vi.fn((sweep, label, hooks) => {
      const timeline = gsap.timeline({ paused: true }).to({}, { duration: 1 })

      sweeps.push({ sweep, label, hooks, timeline })

      return timeline
    })
  }
})

const CARD = { id: 7, deck_id: 1 }

const PREVIEW = testPreview(CARD.id, 40, [
  { key: 'steady_hand', fortune: 0.1, points: 0 },
  { key: 'hot_hand', fortune: 0.2, points: 0 }
])

const SWEEP = { beat: 'sweep', card_id: CARD.id, points: 40, steps: PREVIEW.steps }

const unmounts = []

function el() {
  return document.createElement('span')
}

function arrival(beat, card_id = CARD.id) {
  return { bank: 'still', shown: { points: 0, fortune: 1 }, arrival: { card_id, beat } }
}

function setup({
  score_beat = arrival('sweep'),
  labelled = true,
  held = () => null,
  arrival_preview = PREVIEW
} = {}) {
  const handles = { registerCardScore: vi.fn(), unregisterCardScore: vi.fn() }
  const label = { points: el(), fortune: el() }
  const cards = [el(), el(), el()]
  const floaters = [el(), el(), el()]

  mockSessionContext({
    view: {
      score_beat,
      arrival_preview,
      session_loadout: ['beginners_luck', 'steady_hand', 'hot_hand'],
      active_card: CARD,
      handing_off: false,
      departing: null,
      card_away: false
    },
    handles
  })

  const targets = {
    points: () => (labelled ? label.points : undefined),
    fortune: () => (labelled ? label.fortune : undefined),
    cards: () => cards,
    floaters: () => floaters
  }
  const { result, unmount } = withSetup(() => useCardScoreMotion(targets, held))
  unmounts.push(unmount)

  return {
    result,
    handles,
    label,
    cards,
    floaters,
    card_score: () => handles.registerCardScore.mock.calls[0][0]
  }
}

function dispatched() {
  return firstArgs(sessionDispatch)
}

function view() {
  return useStudySessionContext().view
}

beforeEach(() => {
  motion.quiet = false
  sweeps.length = 0
  sessionDispatch.mockClear()
  emitSfx.mockClear()
})

afterEach(() => {
  while (unmounts.length > 0) unmounts.pop()()
  gsap.globalTimeline.clear()
})

describe('useCardScoreMotion', () => {
  test('registers its handle on mount and unregisters it on unmount', () => {
    const { handles, card_score } = setup()

    expect(handles.registerCardScore).toHaveBeenCalledOnce()

    unmounts.pop()()

    expect(handles.unregisterCardScore).toHaveBeenCalledExactlyOnceWith(card_score())
  })

  test('under quiet motion a sweep reports done at once', () => {
    motion.quiet = true
    const { card_score } = setup()

    card_score().play(SWEEP)

    expect(sweeps).toHaveLength(0)
    expect(dispatched()).toEqual([{ type: 'score-swept' }])
  })

  test('a sweep with no label to count onto reports done at once', () => {
    const { card_score } = setup({ labelled: false })

    card_score().play(SWEEP)

    expect(dispatched()).toEqual([{ type: 'score-swept' }])
  })

  test('sweeps every loadout slot from the bare points, firing the ones that fire', () => {
    const { card_score, label, cards, floaters } = setup()

    card_score().play(SWEEP)
    const [{ sweep, label: counted_on }] = sweeps

    expect(sweep.base).toEqual({ points: 40, fortune: 0 })
    expect(counted_on).toEqual(label)
    expect(sweep.slots).toEqual([
      { card: cards[0], floater: floaters[0], total: null },
      { card: cards[1], floater: floaters[1], total: { points: 40, fortune: 0.1 } },
      { card: cards[2], floater: floaters[2], total: { points: 40, fortune: 0.3 } }
    ])
  })

  test("fires a points firing's slot with its points, keeping the base points apart", () => {
    const { steps } = testPreview(CARD.id, 40, [{ key: 'steady_hand', fortune: 0, points: 12 }])
    const { card_score, cards, floaters } = setup()

    card_score().play({ ...SWEEP, steps })
    const [{ sweep }] = sweeps

    expect(sweep.base).toEqual({ points: 40, fortune: 0 })
    expect(sweep.slots[1]).toEqual({
      card: cards[1],
      floater: floaters[1],
      total: { points: 52, fortune: 0 }
    })
  })

  test("settles on the base points plus a points firing's raise", async () => {
    const arrival_preview = testPreview(CARD.id, 40, [
      { key: 'steady_hand', fortune: 0, points: 12 }
    ])
    const { card_score, result } = setup({ arrival_preview })

    card_score().play({ ...SWEEP, steps: arrival_preview.steps })
    sweeps[0].timeline.progress(1)
    await flushPromises()

    expect(result.shown.value).toEqual({ points: 52, fortune: 0 })
  })

  test('reports done only once the sweep settles', async () => {
    const { card_score } = setup()

    card_score().play(SWEEP)
    await flushPromises()

    expect(dispatched()).toEqual([])

    sweeps[0].timeline.progress(1)
    await flushPromises()

    expect(dispatched()).toEqual([{ type: 'score-swept' }])
  })

  test('shows the count in flight, then the full worth once it settles', async () => {
    const { card_score, result } = setup()

    card_score().play(SWEEP)

    expect(result.shown.value).toEqual({ points: 0, fortune: 0 })

    sweeps[0].hooks.onPoints(40)

    expect(result.shown.value).toEqual({ points: 40, fortune: 0 })

    sweeps[0].hooks.onFortune(0.1)

    expect(result.shown.value).toEqual({ points: 40, fortune: 0.1 })

    sweeps[0].timeline.progress(1)
    await flushPromises()

    expect(result.shown.value).toEqual({ points: 40, fortune: 0.3 })
  })

  test('ticks once per point counted', () => {
    const { card_score } = setup()

    card_score().play(SWEEP)
    sweeps[0].hooks.onPoints(41)

    expect(emitSfx).toHaveBeenCalledExactlyOnceWith('gesture.tick')
  })

  test('climbs the payout deal ladder as each power-up fires', () => {
    const { card_score } = setup()

    card_score().play(SWEEP)
    sweeps[0].hooks.onFire(0)
    sweeps[0].hooks.onFire(1)
    sweeps[0].hooks.onFire(7)

    expect(emitSfx.mock.calls).toEqual([['payout.deal-1'], ['payout.deal-2'], ['payout.deal-5']])
  })

  test('a new sweep cuts the one in flight, reporting only once', async () => {
    const { card_score } = setup()

    card_score().play(SWEEP)
    card_score().play(SWEEP)
    sweeps[1].timeline.progress(1)
    await flushPromises()

    expect(sweeps[0].timeline.isActive()).toBe(false)
    expect(dispatched()).toEqual([{ type: 'score-swept' }])
  })
})

describe('the card score visibility', () => {
  test.each([
    ['sweep', true],
    ['swept', true],
    ['arriving', false]
  ])('on the %s beat, shows=%s', (beat, shows) => {
    const { result } = setup({ score_beat: arrival(beat) })

    expect(result.visible.value).toBe(shows)
  })

  test("hides a score that isn't the active card's", () => {
    const { result } = setup({ score_beat: arrival('swept', 99) })

    expect(result.visible.value).toBe(false)
  })

  test('hides with no arrival at all', () => {
    const { result } = setup({ score_beat: { bank: 'still', shown: {}, arrival: null } })

    expect(result.visible.value).toBe(false)
  })

  test('hides while a card hands off', () => {
    const { result } = setup()

    view().handing_off.value = true

    expect(result.visible.value).toBe(false)
  })

  test('hides while the card is away for a Draw Again offer', () => {
    const { result } = setup()

    view().card_away.value = true

    expect(result.visible.value).toBe(false)

    view().card_away.value = false

    expect(result.visible.value).toBe(true)
  })

  test('hides while a card departs', () => {
    const { result } = setup()

    view().departing.value = { card: CARD, side: 'back' }

    expect(result.visible.value).toBe(false)
  })

  test('hides while the active card is held in a drag', () => {
    const { result } = setup({ held: () => CARD.id })

    expect(result.visible.value).toBe(false)
  })
})
