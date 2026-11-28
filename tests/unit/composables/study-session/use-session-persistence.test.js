import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { useSessionPersistence } from '@/views/study-session/composables/use-session-persistence'

function makeEngine() {
  return {
    record: ref(null),
    state: ref('studying'),
    setCards: vi.fn(),
    restoreCards: vi.fn(),
    startSession: vi.fn()
  }
}

function makeRewards() {
  return { restore: vi.fn() }
}

function makeRecord(overrides = {}) {
  return {
    session_id: 'sess-live',
    deck_ids: [7, 8],
    queue: [1, 2],
    phase: 'studying',
    entries: [
      { card_id: 1, result: { card_id: 1, passed: true }, review: {}, save: 'saved' },
      { card_id: 2, result: { card_id: 2, passed: true }, review: {}, save: 'pending' }
    ],
    ...overrides
  }
}

function makePersisted(overrides = {}) {
  return {
    session_id: 'sess-restored',
    deck_ids: [1],
    card_ids: [1, 2],
    results: [{ card_id: 1, passed: true }],
    completed: false,
    ...overrides
  }
}

function stored() {
  return JSON.parse(sessionStorage.getItem('study-session'))
}

describe('useSessionPersistence', () => {
  let engine
  let rewards

  beforeEach(() => {
    sessionStorage.clear()
    engine = makeEngine()
    rewards = makeRewards()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function setup(deck_ids = [7, 8]) {
    return useSessionPersistence({ deck_ids, engine, study_rewards: rewards })
  }

  describe('persist', () => {
    test("writes the record's snapshot", async () => {
      engine.record.value = makeRecord()
      const persistence = setup()

      persistence.persist()
      await nextTick()

      expect(stored()).toEqual({
        session_id: 'sess-live',
        deck_ids: [7, 8],
        card_ids: [1, 2],
        results: [{ card_id: 1, passed: true }],
        completed: false
      })
    })

    test('writes nothing before any seed or restore', async () => {
      const persistence = setup()

      persistence.persist()
      await nextTick()

      expect(sessionStorage.getItem('study-session')).toBeNull()
    })

    test('marks completed once the record reaches the summary', async () => {
      engine.record.value = makeRecord({ phase: 'summary' })
      const persistence = setup()

      persistence.persist()
      await nextTick()

      expect(stored().completed).toBe(true)
    })
  })

  describe('onSeed', () => {
    test('seeds the engine with the cards, a fresh session id and the deck ids', () => {
      const uuid_spy = vi
        .spyOn(crypto, 'randomUUID')
        .mockReturnValue('22222222-0000-4000-8000-000000000000')
      const persistence = setup()
      const cards = [{ id: 1 }]

      persistence.onSeed(cards)

      expect(uuid_spy).toHaveBeenCalledOnce()
      expect(engine.setCards).toHaveBeenCalledWith(cards, {
        session_id: '22222222-0000-4000-8000-000000000000',
        deck_ids: [7, 8]
      })
    })

    test('mints a different id on each seed', () => {
      const persistence = setup()

      persistence.onSeed([])
      persistence.onSeed([])

      const [[, first], [, second]] = engine.setCards.mock.calls
      expect(second.session_id).not.toBe(first.session_id)
    })
  })

  describe('onRestore', () => {
    test('hands the raw cards and the snapshot to the engine without minting an id', () => {
      const uuid_spy = vi.spyOn(crypto, 'randomUUID')
      const persistence = setup()
      const persisted = makePersisted()

      persistence.onRestore(['raw-card'], persisted)

      expect(uuid_spy).not.toHaveBeenCalled()
      expect(engine.restoreCards).toHaveBeenCalledWith(['raw-card'], persisted)
    })

    test('starts the session silently when the state is not summary', () => {
      const persistence = setup()

      persistence.onRestore(['raw-card'], makePersisted())

      expect(engine.startSession).toHaveBeenCalledWith({ silent: true })
    })

    test('does not start the session when the state lands on summary', () => {
      engine.restoreCards.mockImplementation(() => {
        engine.state.value = 'summary'
      })
      const persistence = setup()

      persistence.onRestore(['raw-card'], makePersisted({ completed: true }))

      expect(engine.startSession).not.toHaveBeenCalled()
    })

    test('recovers the rewards from the raw cards, results and completed flag', () => {
      const persistence = setup()

      persistence.onRestore(['raw-card'], makePersisted({ completed: true }))

      expect(rewards.restore).toHaveBeenCalledWith({
        cards: ['raw-card'],
        results: [{ card_id: 1, passed: true }],
        completed: true
      })
    })

    test('recovers the rewards before the engine restores, so a restore that ends the session finishes on recovered passes', () => {
      const persistence = setup()

      persistence.onRestore(['raw-card'], makePersisted())

      const [restore_order] = rewards.restore.mock.invocationCallOrder
      const [engine_order] = engine.restoreCards.mock.invocationCallOrder
      expect(restore_order).toBeLessThan(engine_order)
    })
  })
})
