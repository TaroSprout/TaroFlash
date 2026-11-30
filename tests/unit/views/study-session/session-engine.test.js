import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { Rating } from 'ts-fsrs'
import { createStudySession } from '@/views/study-session/session-engine'
import { SUMMARY_HOLD_MS } from '@/views/study-session/study-session'
import { isAwardFact } from '@/views/study-session/session-facts'
import { studyEntry } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const SESSION_ID = '33333333-0000-4000-8000-000000000000'

const DECKS = [{ id: 1, title: 'Deck' }]

function card(id, overrides = {}) {
  return { id, deck_id: 1, front_text: `front ${id}`, review: null, ...overrides }
}

function snapshot(overrides = {}) {
  return {
    version: 2,
    session_id: 'sess-1',
    deck_ids: [1],
    queue: [],
    entries: [],
    sides: {},
    closed: false,
    completed: false,
    ...overrides
  }
}

function fakePorts({ cards = [card(1), card(2)], stored, rewarding = true } = {}) {
  const timers = []

  return {
    timers,
    ports: {
      api: {
        fetchBootstrap: vi.fn().mockResolvedValue({ decks: DECKS, cards }),
        fetchCards: vi.fn().mockResolvedValue([]),
        saveReview: vi.fn().mockResolvedValue('saved'),
        flushDeckReviews: vi.fn(),
        closeSession: vi.fn().mockResolvedValue(undefined),
        saveCard: vi.fn().mockResolvedValue(undefined),
        deleteCards: vi.fn().mockResolvedValue(undefined)
      },
      storage: { read: vi.fn(() => stored), write: vi.fn(), clear: vi.fn() },
      clock: {
        now: vi.fn(() => NOW),
        after: vi.fn((ms, fn) => {
          const timer = { ms, fn, cancelled: false }
          timers.push(timer)

          return () => (timer.cancelled = true)
        })
      },
      random: { next: vi.fn(() => 0.25), uuid: vi.fn(() => SESSION_ID) },
      prefs: { ordering: vi.fn(() => 'sequential') },
      rewards: { enabled: vi.fn(() => rewarding), award: vi.fn() },
      notices: {
        saveFailed: vi.fn(),
        loadFailed: vi.fn(),
        cardSaveFailed: vi.fn(),
        deleteFailed: vi.fn()
      },
      host: { exit: vi.fn() }
    }
  }
}

function makeEngine({ deck_ids = [1], ...options } = {}) {
  const { ports, timers } = fakePorts(options)
  const engine = createStudySession({ deck_ids }, ports)

  return { engine, ports, timers }
}

async function openEngine(made) {
  made.engine.dispatch({ type: 'open' })
  await flushPromises()

  return made
}

function openedEngine(options) {
  const made = makeEngine(options)

  return openEngine(made)
}

async function studyingEngine(options) {
  const made = await openedEngine(options)
  made.engine.dispatch({ type: 'start' })

  return made
}

function recordOf(engine) {
  return engine.getState().record
}

describe('opening', () => {
  test('reads the stored snapshot and fetches the bootstrap for the deck ids', () => {
    const { engine, ports } = makeEngine({ deck_ids: [1, 2] })

    engine.dispatch({ type: 'open' })

    expect(ports.storage.read).toHaveBeenCalledOnce()
    expect(ports.api.fetchBootstrap).toHaveBeenCalledExactlyOnceWith([1, 2])
    expect(engine.getState().status).toBe('loading')
  })

  test('seeds the bootstrap cards on the cover, under a minted id', async () => {
    const { engine } = await openedEngine()

    expect(engine.getState().status).toBe('live')
    expect(recordOf(engine)).toMatchObject({ session_id: SESSION_ID, queue: [1, 2] })
    expect(recordOf(engine).phase).toBe('cover')
  })

  test('drafts the queue with the ordering pref read when the bootstrap arrives', async () => {
    const { engine, ports } = makeEngine()
    engine.dispatch({ type: 'open' })

    expect(ports.prefs.ordering).not.toHaveBeenCalled()

    await flushPromises()

    expect(ports.prefs.ordering).toHaveBeenCalledOnce()
  })

  test('dates never-reviewed cards at the clock', async () => {
    const { engine } = await openedEngine()

    expect(engine.getState().cards.get(1).review.due).toEqual(NOW)
  })

  test('persists the seeded record', async () => {
    const { engine, ports } = await openedEngine()

    expect(ports.storage.write).toHaveBeenLastCalledWith(
      expect.objectContaining({ session_id: recordOf(engine).session_id })
    )
  })

  test('fetches nothing and exits when there are no decks to study', async () => {
    const { engine, ports } = makeEngine({ deck_ids: [] })

    engine.dispatch({ type: 'open' })
    await flushPromises()

    expect(ports.api.fetchBootstrap).not.toHaveBeenCalled()
    expect(ports.host.exit).toHaveBeenCalledOnce()
    expect(engine.getState().status).toBe('released')
  })

  test('opens only once', async () => {
    const { engine, ports } = await openedEngine()

    engine.dispatch({ type: 'open' })
    await flushPromises()

    expect(ports.api.fetchBootstrap).toHaveBeenCalledOnce()
  })
})

describe('a failed load', () => {
  test('lands on load-failed and shows the load notice', async () => {
    const { engine, ports } = makeEngine()
    ports.api.fetchBootstrap.mockRejectedValueOnce(new Error('offline'))

    engine.dispatch({ type: 'open' })
    await flushPromises()

    expect(engine.getState().status).toBe('load-failed')
    expect(ports.notices.loadFailed).toHaveBeenCalledOnce()
  })

  test("the notice's retry loads again under a new attempt", async () => {
    const { engine, ports } = makeEngine()
    ports.api.fetchBootstrap.mockRejectedValueOnce(new Error('offline'))
    engine.dispatch({ type: 'open' })
    await flushPromises()
    const [retry] = ports.notices.loadFailed.mock.calls[0]

    retry()
    await flushPromises()

    expect(ports.api.fetchBootstrap).toHaveBeenCalledTimes(2)
    expect(engine.getState().status).toBe('live')
  })

  test('the retry command loads again', async () => {
    const { engine, ports } = makeEngine()
    ports.api.fetchBootstrap.mockRejectedValueOnce(new Error('offline'))
    engine.dispatch({ type: 'open' })
    await flushPromises()

    engine.dispatch({ type: 'retry' })
    await flushPromises()

    expect(engine.getState().status).toBe('live')
  })

  test('a failed bootstrap fetches no cards even with a snapshot to resume', async () => {
    const { engine, ports } = makeEngine({ stored: snapshot({ queue: [10] }) })
    ports.api.fetchBootstrap.mockRejectedValueOnce(new Error('offline'))

    engine.dispatch({ type: 'open' })
    await flushPromises()

    expect(ports.api.fetchCards).not.toHaveBeenCalled()
  })
})

describe('a refresh-resume', () => {
  test('fetches every snapshot card id — including already-reviewed ones', async () => {
    const stored = snapshot({ queue: [10, 11, 12, 13], entries: [studyEntry(10), studyEntry(12)] })

    const { ports } = await openedEngine({ stored })

    expect(ports.api.fetchCards).toHaveBeenCalledExactlyOnceWith([10, 11, 12, 13])
  })

  test('restores the fetched cards with a roll per snapshot entry, resuming studying', async () => {
    const stored = snapshot({ queue: [10, 11, 12], entries: [studyEntry(10), studyEntry(11)] })
    const { engine, ports } = makeEngine({ stored })
    ports.api.fetchCards.mockResolvedValue([card(10), card(11), card(12)])

    engine.dispatch({ type: 'open' })
    await flushPromises()

    expect(ports.random.next).toHaveBeenCalledTimes(2)
    expect(recordOf(engine)).toMatchObject({ session_id: 'sess-1', phase: 'studying' })
  })

  test('fetches nothing by id when the snapshot queue is empty', async () => {
    const { engine, ports } = await openedEngine({
      stored: snapshot({ queue: [], completed: true })
    })

    expect(ports.api.fetchCards).not.toHaveBeenCalled()
    expect(engine.getState().status).toBe('live')
  })

  test('a failed card fetch lands on load-failed', async () => {
    const { engine, ports } = makeEngine({ stored: snapshot({ queue: [10] }) })
    ports.api.fetchCards.mockRejectedValueOnce(new Error('offline'))

    engine.dispatch({ type: 'open' })
    await flushPromises()

    expect(engine.getState().status).toBe('load-failed')
  })

  test('clears a snapshot of other decks and seeds fresh', async () => {
    const stored = snapshot({ deck_ids: [1, 2], queue: [10] })

    const { engine, ports } = await openedEngine({ deck_ids: [1, 3], stored })

    expect(ports.storage.clear).toHaveBeenCalledOnce()
    expect(ports.api.fetchCards).not.toHaveBeenCalled()
    expect(recordOf(engine).session_id).toBe(SESSION_ID)
  })
})

describe('grading', () => {
  test('schedules the active card at the clock and saves it', async () => {
    const { engine, ports } = await studyingEngine()

    engine.dispatch({ type: 'grade', rating: Rating.Good })

    expect(ports.clock.now).toHaveBeenCalled()
    expect(ports.api.saveReview).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ card_id: 1, deck_id: 1, session_id: SESSION_ID })
    )
    expect(recordOf(engine).entries[0]).toMatchObject({ card_id: 1, save: 'pending' })
  })

  test('a confirmed save settles the entry as saved without rolling', async () => {
    const { engine, ports } = await studyingEngine()

    engine.dispatch({ type: 'grade', rating: Rating.Good })
    await flushPromises()

    expect(recordOf(engine).entries[0].save).toBe('saved')
    expect(ports.random.next).not.toHaveBeenCalled()
  })

  test('a failed save rolls a slot and shows the save notice', async () => {
    const { engine, ports } = await studyingEngine()
    ports.api.saveReview.mockResolvedValueOnce('failed')

    engine.dispatch({ type: 'grade', rating: Rating.Good })
    await flushPromises()

    expect(ports.random.next).toHaveBeenCalledOnce()
    expect(ports.notices.saveFailed).toHaveBeenCalledOnce()
  })

  test('a grade with no active card changes nothing', async () => {
    const { engine, ports } = await openedEngine({ cards: [] })
    const before = engine.getState()

    engine.dispatch({ type: 'grade', rating: Rating.Good })

    expect(engine.getState()).toBe(before)
    expect(ports.api.saveReview).not.toHaveBeenCalled()
  })
})

describe('exit', () => {
  test('releases, clears the snapshot, and leaves through the host', async () => {
    const { engine, ports } = await openedEngine()

    engine.dispatch({ type: 'exit' })

    expect(engine.getState().status).toBe('released')
    expect(ports.storage.clear).toHaveBeenCalledOnce()
    expect(ports.host.exit).toHaveBeenCalledOnce()
  })
})

describe('leave', () => {
  test('with a save in flight holds, then lands on the summary once the hold expires', async () => {
    const { engine, ports, timers } = await studyingEngine()
    ports.api.saveReview.mockReturnValue(new Promise(() => {}))
    engine.dispatch({ type: 'grade', rating: Rating.Good })

    engine.dispatch({ type: 'leave' })

    expect(recordOf(engine).phase).toBe('ending')
    expect(timers.map((timer) => timer.ms)).toEqual([SUMMARY_HOLD_MS])

    timers[0].fn()

    expect(recordOf(engine).phase).toBe('summary')
  })

  test('after a saved grade flushes the decks and closes the session', async () => {
    const { engine, ports } = await studyingEngine()
    engine.dispatch({ type: 'grade', rating: Rating.Good })
    await flushPromises()

    engine.dispatch({ type: 'leave' })
    await flushPromises()

    expect(recordOf(engine).phase).toBe('summary')
    expect(ports.api.flushDeckReviews).toHaveBeenCalledExactlyOnceWith([1])
    expect(ports.api.closeSession).toHaveBeenCalledExactlyOnceWith(SESSION_ID)
    expect(recordOf(engine).closed).toBe(true)
    expect(ports.host.exit).not.toHaveBeenCalled()
  })

  test('a failed close leaves the record unclosed', async () => {
    const { engine, ports } = await studyingEngine()
    ports.api.closeSession.mockRejectedValueOnce(new Error('offline'))
    engine.dispatch({ type: 'grade', rating: Rating.Good })
    await flushPromises()

    engine.dispatch({ type: 'leave' })
    await flushPromises()

    expect(recordOf(engine).closed).toBe(false)
  })

  test('with nothing graded releases the session', async () => {
    const { engine, ports } = await studyingEngine()

    engine.dispatch({ type: 'leave' })

    expect(engine.getState().status).toBe('released')
    expect(ports.host.exit).toHaveBeenCalledOnce()
  })
})

describe('card content', () => {
  test('a save writes the card through the api port, saving until it settles', async () => {
    const { engine, ports } = await openedEngine()
    const card = engine.getState().cards.get(1)

    engine.dispatch({ type: 'save-card', card_id: 1, values: { front_text: 'Edited' } })

    expect(ports.api.saveCard).toHaveBeenCalledExactlyOnceWith(card, { front_text: 'Edited' })
    expect(engine.getState().saving).toBe(true)

    await flushPromises()

    expect(engine.getState().saving).toBe(false)
    expect(engine.getState().cards.get(1).front_text).toBe('Edited')
  })

  test('a failed save keeps the card and notifies through the notices port', async () => {
    const { engine, ports } = await openedEngine()
    ports.api.saveCard.mockRejectedValueOnce(new Error('offline'))

    engine.dispatch({ type: 'save-card', card_id: 1, values: { front_text: 'Edited' } })
    await flushPromises()

    expect(engine.getState().saving).toBe(false)
    expect(engine.getState().cards.get(1).front_text).toBe('front 1')
    expect(ports.notices.cardSaveFailed).toHaveBeenCalledOnce()
  })

  test('a save that fails after the engine is disposed still notifies', async () => {
    const { engine, ports } = await openedEngine()
    ports.api.saveCard.mockRejectedValueOnce(new Error('offline'))

    engine.dispatch({ type: 'save-card', card_id: 1, values: { front_text: 'Edited' } })
    engine.dispose()
    await flushPromises()

    expect(ports.notices.cardSaveFailed).toHaveBeenCalledOnce()
  })

  test('a delete writes through the api port and drops the cards once it settles', async () => {
    const { engine, ports } = await openedEngine()
    const card = engine.getState().cards.get(1)

    engine.dispatch({ type: 'delete-cards', card_ids: [1] })

    expect(ports.api.deleteCards).toHaveBeenCalledExactlyOnceWith([card])
    expect(recordOf(engine).queue).toEqual([1, 2])

    await flushPromises()

    expect(recordOf(engine).queue).toEqual([2])
  })

  test('a failed delete keeps the cards and notifies through the notices port', async () => {
    const { engine, ports } = await openedEngine()
    ports.api.deleteCards.mockRejectedValueOnce(new Error('offline'))

    engine.dispatch({ type: 'delete-cards', card_ids: [1] })
    await flushPromises()

    expect(recordOf(engine).queue).toEqual([1, 2])
    expect(ports.notices.deleteFailed).toHaveBeenCalledOnce()
  })

  test('a removal drops the card from the queue', async () => {
    const { engine } = await openedEngine()

    engine.dispatch({ type: 'card-removed', card_id: 1 })

    expect(recordOf(engine).queue).toEqual([2])
  })
})

describe('subscribers', () => {
  test('hear the new state before its effects run', async () => {
    const { engine, ports } = await studyingEngine()
    const seen = []
    engine.subscribe((session) => seen.push(session.record.entries.length))
    ports.api.saveReview.mockImplementation(() => {
      seen.push('save')

      return new Promise(() => {})
    })

    engine.dispatch({ type: 'grade', rating: Rating.Good })

    expect(seen).toEqual([1, 'save'])
  })

  test('hear the facts of the transition beside its state', async () => {
    const { engine } = await studyingEngine()
    const listener = vi.fn()
    engine.subscribe(listener)

    engine.dispatch({ type: 'grade', rating: Rating.Good })

    const [session, facts] = listener.mock.calls[0]
    expect(session).toBe(engine.getState())
    expect(facts).toEqual([{ kind: 'card-served', card_id: 2 }])
  })

  test('hear nothing for an event that leaves the state alone', async () => {
    const { engine } = await openedEngine()
    const listener = vi.fn()
    engine.subscribe(listener)

    engine.dispatch({ type: 'retry' })

    expect(listener).not.toHaveBeenCalled()
  })

  test('hear nothing once unsubscribed', async () => {
    const { engine } = await openedEngine()
    const listener = vi.fn()
    const unsubscribe = engine.subscribe(listener)

    unsubscribe()
    engine.dispatch({ type: 'start' })

    expect(listener).not.toHaveBeenCalled()
  })
})

describe('dispose', () => {
  test('drops a bootstrap that arrives after it', async () => {
    const { engine } = makeEngine()
    engine.dispatch({ type: 'open' })

    engine.dispose()
    await flushPromises()

    expect(engine.getState().status).toBe('loading')
  })

  test('drops a save that settles after it', async () => {
    const { engine } = await studyingEngine()
    engine.dispatch({ type: 'grade', rating: Rating.Good })

    engine.dispose()
    await flushPromises()

    expect(recordOf(engine).entries[0].save).toBe('pending')
  })

  test('cancels a pending hold', async () => {
    const { engine, ports, timers } = await studyingEngine()
    ports.api.saveReview.mockReturnValue(new Promise(() => {}))
    engine.dispatch({ type: 'grade', rating: Rating.Good })
    engine.dispatch({ type: 'leave' })

    engine.dispose()

    expect(timers[0].cancelled).toBe(true)
  })

  test('ignores commands after it', async () => {
    const { engine } = await openedEngine()
    const before = engine.getState()

    engine.dispose()
    engine.dispatch({ type: 'start' })

    expect(engine.getState()).toBe(before)
  })
})

describe('awards', () => {
  test('hand an earned award to the rewards port', async () => {
    const cards = Array.from({ length: 12 }, (_, i) => card(i + 1))
    const { engine, ports } = await studyingEngine({ cards })

    for (const _ of cards) {
      engine.dispatch({ type: 'grade', rating: Rating.Good })
      await flushPromises()
    }

    expect(ports.rewards.award).toHaveBeenCalled()
  })

  test('strip award facts and effects while rewards are off, though the record still counts them', async () => {
    const cards = Array.from({ length: 12 }, (_, i) => card(i + 1))
    const { engine, ports } = await studyingEngine({ cards, rewarding: false })
    const heard = []
    engine.subscribe((_, facts) => heard.push(...facts))

    for (const _ of cards) {
      engine.dispatch({ type: 'grade', rating: Rating.Good })
      await flushPromises()
    }

    expect(ports.rewards.award).not.toHaveBeenCalled()
    expect(heard.filter(isAwardFact)).toEqual([])
    expect(heard.some((fact) => fact.kind === 'card-served')).toBe(true)
    expect(recordOf(engine).awarded.pass_clips.length).toBeGreaterThan(0)
  })
})

describe('the card-served fact', () => {
  function isServingPhase(record) {
    return record.phase === 'cover' || record.phase === 'studying'
  }

  function unserved(record, card_id) {
    const save = record.entries.find((entry) => entry.card_id === card_id)?.save

    return save === undefined || (save === 'failed' && isServingPhase(record))
  }

  function servingId(session) {
    if (session.status !== 'live' || !isServingPhase(session.record)) return null

    const { record } = session

    return record.queue.find((id) => unserved(record, id)) ?? null
  }

  function heardBy(engine) {
    const heard = []
    let previous = engine.getState()

    engine.subscribe((session, facts) => {
      heard.push({ before: previous, after: session, facts })
      previous = session
    })

    return heard
  }

  async function grades(engine, count) {
    for (let index = 0; index < count; index++) {
      engine.dispatch({ type: 'grade', rating: Rating.Good })
      await flushPromises()
    }
  }

  async function opened(made) {
    const heard = heardBy(made.engine)
    await openEngine(made)

    return heard
  }

  const SCENARIOS = {
    'a session graded through to its summary': async () => {
      const made = makeEngine({ cards: [card(1), card(2), card(3)] })
      const heard = await opened(made)
      made.engine.dispatch({ type: 'start' })
      await grades(made.engine, 3)

      return heard
    },
    'failed saves re-served after the active card': async () => {
      const made = makeEngine({ cards: [card(1), card(2), card(3)] })
      made.ports.api.saveReview
        .mockResolvedValueOnce('failed')
        .mockResolvedValueOnce('saved')
        .mockResolvedValueOnce('failed')
      const heard = await opened(made)
      made.engine.dispatch({ type: 'start' })
      await grades(made.engine, 6)

      return heard
    },
    'cards removed and deleted, active or not': async () => {
      const made = makeEngine({ cards: [card(1), card(2), card(3), card(4), card(5)] })
      const heard = await opened(made)
      made.engine.dispatch({ type: 'card-removed', card_id: 3 })
      made.engine.dispatch({ type: 'card-removed', card_id: 1 })
      made.engine.dispatch({ type: 'start' })
      made.engine.dispatch({ type: 'delete-cards', card_ids: [2, 5] })
      await flushPromises()
      made.engine.dispatch({ type: 'card-removed', card_id: 4 })

      return heard
    },
    'a stop with a save in flight': async () => {
      const made = makeEngine({ cards: [card(1), card(2), card(3)] })
      made.ports.api.saveReview.mockReturnValueOnce(new Promise(() => {}))
      const heard = await opened(made)
      made.engine.dispatch({ type: 'start' })
      await grades(made.engine, 1)
      made.engine.dispatch({ type: 'leave' })
      made.timers[0].fn()

      return heard
    },
    'a refresh-resume re-serving an unconfirmed save': async () => {
      const entries = [studyEntry(10), { ...studyEntry(11), save: 'pending' }]
      const made = makeEngine({ stored: snapshot({ queue: [10, 11, 12], entries }) })
      made.ports.api.fetchCards.mockResolvedValue([card(10), card(11), card(12)])
      const heard = await opened(made)
      await grades(made.engine, 1)

      return heard
    }
  }

  test.each(Object.keys(SCENARIOS))(
    'fires exactly when the served card changes: %s',
    async (name) => {
      const heard = await SCENARIOS[name]()

      expect(heard.length).toBeGreaterThan(1)

      for (const { before, after, facts } of heard) {
        const served = facts.filter((fact) => fact.kind === 'card-served')
        const next = servingId(after)
        const expected = next !== null && next !== servingId(before) ? [next] : []

        expect(served.map((fact) => fact.card_id)).toEqual(expected)
      }
    }
  )
})
