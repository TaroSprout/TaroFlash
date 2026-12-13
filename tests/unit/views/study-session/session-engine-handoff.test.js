import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { createStudySession } from '@/views/study-session/shell/session-engine'
import { viewOf } from '@/views/study-session/machine/session-view'
import { intentInput } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'back' }]

const OTHER_DECK_ID = 2

const FORGOTTEN = {
  state: 'Review',
  stability: 1,
  difficulty: 5,
  due: '2025-01-02T00:00:00Z',
  last_review: '2025-01-01T00:00:00Z',
  reps: 3,
  lapses: 0,
  scheduled_days: 1,
  elapsed_days: 0,
  learning_steps: 0
}

function card(id, review = null) {
  return { id, deck_id: 1, front_text: `front ${id}`, review }
}

function fakePorts(cards, { save = () => Promise.resolve('saved') }) {
  return {
    api: {
      fetchBootstrap: vi.fn().mockResolvedValue({
        decks: DECKS,
        cards,
        top_up: [],
        run: { stage: 1, tier: 0, moons: [], rounds: [] }
      }),
      fetchCards: vi.fn().mockResolvedValue([]),
      saveReview: vi.fn(save),
      flushDeckReviews: vi.fn(),
      closeSession: vi.fn().mockResolvedValue(undefined),
      recordRound: vi.fn().mockResolvedValue(undefined)
    },
    storage: { read: vi.fn(), write: vi.fn(), clear: vi.fn() },
    clock: { now: () => NOW, after: vi.fn(() => () => undefined) },
    random: { next: () => 0.25, uuid: () => 'sess-1' },
    rewards: {
      powerUps: () => ({ equipped: [], charges: {} }),
      settled: () => Promise.resolve(),
      award: vi.fn(),
      spend: vi.fn(),
      grant: vi.fn()
    },
    notices: { saveFailed: vi.fn(), loadFailed: vi.fn() },
    host: { exit: vi.fn() }
  }
}

async function studying(cards, { save } = {}) {
  const ports = {
    ...fakePorts(cards, { save }),
    card: { fling: vi.fn() },
    score: { play: vi.fn() },
    covers: { warm: vi.fn() },
    sfx: vi.fn(),
    prompts: {}
  }
  const engine = createStudySession({ deck_ids: [1] }, ports)

  engine.open()
  await flushPromises()
  engine.dispatch({ type: 'intent', intent: { kind: 'deal' } })
  engine.dispatch({ type: 'intent', intent: { kind: 'start' } })
  engine.dispatch({ type: 'deal-in-done' })
  engine.dispatch({ type: 'flip-in-done' })
  ports.sfx.mockClear()

  return { engine, ports }
}

function release(engine, grade = Rating.Good) {
  const graded = intentInput({ kind: 'grade', grade })

  engine.dispatch(graded)
}

function fling(engine, grade = Rating.Good) {
  release(engine, grade)
  engine.dispatch({ type: 'fling-landed' })
}

function recordOf(engine) {
  return engine.getState().session.record
}

function entriesOf(engine) {
  return recordOf(engine).entries.map((entry) => entry.card_id)
}

function phaseOf(engine) {
  return engine.getState().ui.handoff.phase
}

describe('a grade through the real engine', () => {
  test('flips the incoming card in, then settles idle', async () => {
    const { engine, ports } = await studying([card(1, FORGOTTEN), card(2)])

    fling(engine)

    expect(entriesOf(engine)).toEqual([1])
    expect(engine.getState().ui.handoff).toEqual({
      phase: 'flipping-in',
      incoming_id: 2,
      side: 'back'
    })
    expect(ports.sfx).toHaveBeenCalledExactlyOnceWith('nav.page-forward')

    engine.dispatch({ type: 'flip-in-done' })

    expect(phaseOf(engine)).toBe('idle')
  })

  test('the grade intent reaches the card through the fling port', async () => {
    const { engine, ports } = await studying([card(1), card(2)])

    engine.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Easy } })

    expect(ports.card.fling).toHaveBeenCalledExactlyOnceWith(Rating.Easy)
  })
})

describe('leaving mid-fling', () => {
  test('holds the study page until the graded card lands and its score banks, then opens the summary', async () => {
    const { engine } = await studying([card(1), card(2)])
    release(engine)

    engine.dispatch({ type: 'intent', intent: { kind: 'dismiss' } })
    await flushPromises()

    expect(entriesOf(engine)).toEqual([1])
    expect(recordOf(engine).phase).toBe('summary')
    expect(engine.getState().ui.position).toMatchObject({ phase: 'study', stage: 'studying' })

    engine.dispatch({ type: 'fling-landed' })

    expect(engine.getState().ui.position).toMatchObject({ phase: 'study', stage: 'studying' })
    expect(phaseOf(engine)).toBe('idle')

    engine.dispatch({ type: 'score-banked' })

    expect(engine.getState().ui.position).toEqual({ phase: 'summary' })
  })

  test('the landing that follows the leave grades nothing more', async () => {
    const { engine } = await studying([card(1), card(2)])
    release(engine)
    engine.dispatch({ type: 'intent', intent: { kind: 'leave' } })

    engine.dispatch({ type: 'fling-landed' })

    expect(entriesOf(engine)).toEqual([1])
  })
})

describe('mid-handoff', () => {
  test('the editor stays shut while the handoff runs', async () => {
    const { engine } = await studying([card(1, FORGOTTEN), card(2)])
    fling(engine)

    engine.dispatch({ type: 'intent', intent: { kind: 'edit' } })

    expect(engine.getState().ui.position.overlay).toBeNull()
    expect(viewOf(engine.getState()).can_edit).toBe(false)
  })

  test('dropping the incoming card ends the handoff without grading its successor', async () => {
    const { engine } = await studying([card(1, FORGOTTEN), card(2), card(3)])
    fling(engine)

    engine.dispatch({ type: 'cards-moved', card_ids: [2], deck_id: OTHER_DECK_ID })

    expect(phaseOf(engine)).toBe('idle')
    expect(entriesOf(engine)).toEqual([1])
    expect(viewOf(engine.getState()).preview_card).toBeUndefined()
  })
})

describe('mid-flip-in', () => {
  test('a failed save leaves the incoming card and its flip alone', async () => {
    let fail
    const first = new Promise((resolve) => (fail = resolve))
    const saves = [() => first]
    const { engine } = await studying([card(1), card(2), card(3)], {
      save: () => (saves.shift() ?? (() => Promise.resolve('saved')))()
    })
    fling(engine)
    engine.dispatch({ type: 'flip-in-done' })
    fling(engine)

    fail('failed')
    await flushPromises()

    expect(recordOf(engine).queue).toEqual([1, 2, 3])
    expect(engine.getState().ui.handoff).toMatchObject({ phase: 'flipping-in', incoming_id: 3 })
  })
})
