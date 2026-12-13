import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { createStudySession } from '@/views/study-session/shell/session-engine'
import { intentInput } from '@tests/fixtures/study-session'

const T0 = new Date('2026-03-01T12:00:00.000Z').getTime()

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

const SWIPE = { crossed_fail: true, velocity: 1.4, straightness: 0.8 }

function card(id) {
  return { id, deck_id: 1, front_text: `front ${id}`, review: null }
}

function fakePorts(clock) {
  return {
    api: {
      fetchBootstrap: vi.fn().mockResolvedValue({
        decks: DECKS,
        cards: [card(1), card(2)],
        top_up: [],
        run: { stage: 1, tier: 0, moons: [], rounds: [] }
      }),
      fetchCards: vi.fn().mockResolvedValue([]),
      saveReview: vi.fn(() => new Promise(() => {})),
      flushDeckReviews: vi.fn(),
      closeSession: vi.fn().mockResolvedValue(undefined),
      recordRound: vi.fn().mockResolvedValue(undefined)
    },
    storage: { read: vi.fn(), write: vi.fn(), clear: vi.fn() },
    clock: { now: () => new Date(T0 + clock.ms), after: vi.fn(() => () => undefined) },
    random: { next: () => 0.25, uuid: () => 'sess-1' },
    rewards: {
      powerUps: () => ({ equipped: [], charges: {} }),
      settled: () => Promise.resolve(),
      award: vi.fn(),
      spend: vi.fn(),
      grant: vi.fn()
    },
    notices: { saveFailed: vi.fn(), loadFailed: vi.fn() },
    host: { exit: vi.fn() },
    card: { fling: vi.fn() },
    score: { play: vi.fn() },
    covers: { warm: vi.fn() },
    sfx: vi.fn(),
    prompts: {}
  }
}

async function dealt() {
  const clock = { ms: 0 }
  const ports = fakePorts(clock)
  const engine = createStudySession({ deck_ids: [1] }, ports)

  engine.open()
  await flushPromises()
  engine.dispatch({ type: 'intent', intent: { kind: 'deal' } })
  engine.dispatch({ type: 'intent', intent: { kind: 'start' } })
  engine.dispatch({ type: 'deal-in-done' })

  function at(ms, input) {
    clock.ms = ms
    engine.dispatch(input)
  }

  return { engine, ports, at }
}

const FLIP = intentInput({ kind: 'flip' })

const PASS = intentInput({ kind: 'grade', grade: Rating.Good })

function savedPlay(ports, index = 0) {
  return ports.api.saveReview.mock.calls[index][0].play
}

describe('a saved review', () => {
  test('times think from the card settling in to the reveal, and answer from the reveal', async () => {
    const { ports, at } = await dealt()

    at(500, { type: 'flip-in-done' })
    at(2500, FLIP)
    at(4000, PASS)

    expect(savedPlay(ports)).toMatchObject({ think_ms: 2000, answer_ms: 1500 })
  })

  test('pauses both clocks while the app is in the background', async () => {
    const { ports, at } = await dealt()

    at(0, { type: 'flip-in-done' })
    at(1000, { type: 'app-hidden' })
    at(60_000, { type: 'app-shown' })
    at(61_000, FLIP)
    at(62_000, { type: 'app-hidden' })
    at(120_000, { type: 'app-shown' })
    at(120_500, PASS)

    expect(savedPlay(ports)).toMatchObject({ think_ms: 2000, answer_ms: 1500 })
  })

  test('starts the clock paused for a card that settles in while the app is hidden', async () => {
    const { ports, at } = await dealt()

    at(0, { type: 'app-hidden' })
    at(500, { type: 'flip-in-done' })
    at(30_000, { type: 'app-shown' })
    at(31_000, PASS)

    expect(savedPlay(ports)).toMatchObject({ think_ms: 1000, answer_ms: null })
  })

  test('counts flips back to the front after the reveal', async () => {
    const { ports, at } = await dealt()

    at(0, { type: 'flip-in-done' })
    at(100, FLIP)
    at(200, FLIP)
    at(300, FLIP)
    at(400, FLIP)
    at(500, PASS)

    expect(savedPlay(ports)).toMatchObject({ think_ms: 100, flip_backs: 2 })
  })

  test('carries the swipe of a swiped answer and grades a pass Good', async () => {
    const { ports, at } = await dealt()

    at(0, { type: 'flip-in-done' })
    at(100, intentInput({ kind: 'grade', grade: Rating.Good, swipe: SWIPE }))

    const [vars] = ports.api.saveReview.mock.calls[0]

    expect(vars.play).toEqual({
      think_ms: 100,
      answer_ms: null,
      flip_backs: 0,
      help_used: false,
      swipe: SWIPE
    })
    expect(vars.log.rating).toBe(Rating.Good)
  })

  test('stores no swipe for an answer given without one and grades a fail Again', async () => {
    const { ports, at } = await dealt()

    at(0, { type: 'flip-in-done' })
    at(100, intentInput({ kind: 'grade', grade: Rating.Again }))

    const [vars] = ports.api.saveReview.mock.calls[0]

    expect(vars.play.swipe).toBeNull()
    expect(vars.log.rating).toBe(Rating.Again)
  })

  test('starts a fresh clock for the next card', async () => {
    const { ports, at } = await dealt()

    at(0, { type: 'flip-in-done' })
    at(100, FLIP)
    at(200, FLIP)
    at(300, PASS)
    at(700, { type: 'fling-landed' })
    at(1000, { type: 'flip-in-done' })
    at(1600, PASS)

    expect(savedPlay(ports, 1)).toMatchObject({ think_ms: 600, answer_ms: null, flip_backs: 0 })
  })
})
