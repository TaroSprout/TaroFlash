import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { createStudySession } from '@/views/study-session/session-engine'
import { createSessionPresenter } from '@/views/study-session/presenter-shell'
import { viewOf } from '@/views/study-session/presenter-view'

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

function fakePorts(cards, { rewarding, save = () => Promise.resolve('saved') }) {
  return {
    api: {
      fetchBootstrap: vi.fn().mockResolvedValue({ decks: DECKS, cards }),
      fetchCards: vi.fn().mockResolvedValue([]),
      saveReview: vi.fn(save),
      flushDeckReviews: vi.fn(),
      closeSession: vi.fn().mockResolvedValue(undefined)
    },
    storage: { read: vi.fn(), write: vi.fn(), clear: vi.fn() },
    clock: { now: () => NOW, after: vi.fn(() => () => undefined) },
    random: { next: () => 0.25, uuid: () => 'sess-1' },
    prefs: { ordering: () => 'sequential' },
    rewards: { enabled: () => rewarding, award: vi.fn() },
    notices: { saveFailed: vi.fn(), loadFailed: vi.fn() },
    host: { exit: vi.fn() }
  }
}

async function studying(cards, { rewarding = true, save } = {}) {
  const engine_ports = fakePorts(cards, { rewarding, save })
  const engine = createStudySession({ deck_ids: [1] }, engine_ports)
  const ports = {
    ...engine_ports,
    session: engine.dispatch,
    card: { fling: vi.fn() },
    sfx: vi.fn()
  }
  const presenter = createSessionPresenter(engine, ports)

  presenter.dispatch({ type: 'intent', intent: { kind: 'open' } })
  await flushPromises()
  presenter.dispatch({ type: 'intent', intent: { kind: 'start' } })
  ports.sfx.mockClear()

  return { presenter, ports, engine_ports }
}

function fling(presenter, card_id, grade = Rating.Good) {
  presenter.dispatch({ type: 'fling-started', card_id, grade })
  presenter.dispatch({ type: 'fling-landed' })
}

function recordOf(presenter) {
  return presenter.getState().session.record
}

function entriesOf(presenter) {
  return recordOf(presenter).entries.map((entry) => entry.card_id)
}

function phaseOf(presenter) {
  return presenter.getState().handoff.phase
}

describe('a grade through the real engine', () => {
  test('announces an earned award, then flips the incoming card in, then settles idle', async () => {
    const { presenter, ports } = await studying([card(1, FORGOTTEN), card(2)])

    fling(presenter, 1)

    expect(entriesOf(presenter)).toEqual([1])
    expect(phaseOf(presenter)).toBe('announcing')
    expect(viewOf(presenter.getState()).announcement).toMatchObject({ key: 'close-call-1' })
    expect(ports.sfx).not.toHaveBeenCalled()

    presenter.dispatch({ type: 'announcement-settled' })

    expect(presenter.getState().handoff).toEqual({
      phase: 'flipping-in',
      incoming_id: 2,
      side: 'back'
    })
    expect(ports.sfx).toHaveBeenCalledExactlyOnceWith('nav.page-forward')

    presenter.dispatch({ type: 'flip-in-done' })

    expect(phaseOf(presenter)).toBe('idle')
  })

  test('skips straight to the flip-in when rewards are off', async () => {
    const { presenter } = await studying([card(1, FORGOTTEN), card(2)], { rewarding: false })

    fling(presenter, 1)

    expect(phaseOf(presenter)).toBe('flipping-in')
  })

  test('the grade intent reaches the card through the fling port', async () => {
    const { presenter, ports } = await studying([card(1), card(2)])

    presenter.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Easy } })

    expect(ports.card.fling).toHaveBeenCalledExactlyOnceWith(Rating.Easy)
  })
})

describe('leaving mid-fling', () => {
  test('grades the in-flight card, then stops into the summary', async () => {
    const { presenter } = await studying([card(1), card(2)])
    presenter.dispatch({ type: 'fling-started', card_id: 1, grade: Rating.Good })

    presenter.dispatch({ type: 'intent', intent: { kind: 'dismiss' } })
    await flushPromises()

    expect(entriesOf(presenter)).toEqual([1])
    expect(recordOf(presenter).phase).toBe('summary')
    expect(presenter.getState().position.phase).toBe('summary')
  })

  test('the landing that follows the leave grades nothing more', async () => {
    const { presenter } = await studying([card(1), card(2)])
    presenter.dispatch({ type: 'fling-started', card_id: 1, grade: Rating.Good })
    presenter.dispatch({ type: 'intent', intent: { kind: 'leave' } })

    presenter.dispatch({ type: 'fling-landed' })

    expect(entriesOf(presenter)).toEqual([1])
  })
})

describe('mid-announcement', () => {
  test('opening settings in the ending hold skips the announcement for good', async () => {
    const pending = () => new Promise(() => {})
    const { presenter } = await studying([card(1, FORGOTTEN)], { save: pending })
    fling(presenter, 1)
    expect(viewOf(presenter.getState()).announcement).not.toBeNull()

    presenter.dispatch({ type: 'intent', intent: { kind: 'open-settings' } })
    presenter.dispatch({ type: 'intent', intent: { kind: 'back' } })

    expect(viewOf(presenter.getState()).announcement).toBeNull()
  })

  test('settings stay shut while the handoff is announcing', async () => {
    const { presenter } = await studying([card(1, FORGOTTEN), card(2)])
    fling(presenter, 1)

    presenter.dispatch({ type: 'intent', intent: { kind: 'open-settings' } })

    expect(presenter.getState().position.overlay).toBeNull()
    expect(viewOf(presenter.getState()).can_edit).toBe(false)
  })

  test('dropping the incoming card ends the handoff without grading its successor', async () => {
    const { presenter } = await studying([card(1, FORGOTTEN), card(2), card(3)])
    fling(presenter, 1)

    presenter.dispatch({ type: 'cards-moved', card_ids: [2], deck_id: OTHER_DECK_ID })

    expect(phaseOf(presenter)).toBe('idle')
    expect(entriesOf(presenter)).toEqual([1])
    expect(viewOf(presenter.getState()).preview_card).toBeUndefined()
  })
})

describe('mid-flip-in', () => {
  test('a failed save re-served behind the incoming card leaves its flip alone', async () => {
    let fail
    const first = new Promise((resolve) => (fail = resolve))
    const saves = [() => first]
    const { presenter } = await studying([card(1), card(2), card(3)], {
      save: () => (saves.shift() ?? (() => Promise.resolve('saved')))()
    })
    fling(presenter, 1)
    presenter.dispatch({ type: 'flip-in-done' })
    fling(presenter, 2)

    fail('failed')
    await flushPromises()

    expect(recordOf(presenter).queue.at(-1)).toBe(1)
    expect(presenter.getState().handoff).toMatchObject({ phase: 'flipping-in', incoming_id: 3 })
  })
})
