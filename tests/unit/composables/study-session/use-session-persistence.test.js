import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { useSessionPersistence } from '@/views/study-session/composables/use-session-persistence'

function makeEngine() {
  return {
    cards: ref([]),
    state: ref('studying'),
    durableResults: vi.fn(() => []),
    setCards: vi.fn(),
    restoreCards: vi.fn(),
    startSession: vi.fn()
  }
}

function makeRewards() {
  return { restore: vi.fn(), snapshot: vi.fn(() => ({ close_call_card_ids: [] })) }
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
    test('writes the session id, deck ids, card ids, results and completed flag', async () => {
      vi.spyOn(crypto, 'randomUUID').mockReturnValue('11111111-0000-4000-8000-000000000000')
      engine.cards.value = [{ id: 1 }, { id: 2 }]
      engine.durableResults.mockReturnValue([{ card_id: 1, passed: true }])
      const persistence = setup()
      persistence.onSeed([{ id: 1 }, { id: 2 }])

      persistence.persist()
      await nextTick()

      expect(JSON.parse(sessionStorage.getItem('study-session'))).toEqual({
        session_id: '11111111-0000-4000-8000-000000000000',
        deck_ids: [7, 8],
        card_ids: [1, 2],
        results: [{ card_id: 1, passed: true }],
        completed: false,
        rewards: { close_call_card_ids: [] }
      })
    })

    test("writes the rewards' close-call card ids", async () => {
      rewards.snapshot.mockReturnValue({ close_call_card_ids: [4, 9] })
      const persistence = setup()

      persistence.persist()
      await nextTick()

      expect(JSON.parse(sessionStorage.getItem('study-session')).rewards).toEqual({
        close_call_card_ids: [4, 9]
      })
    })

    test('writes an empty session id before any seed or restore', async () => {
      const persistence = setup()

      persistence.persist()
      await nextTick()

      expect(JSON.parse(sessionStorage.getItem('study-session')).session_id).toBe('')
    })

    test('marks completed once the engine state is summary', async () => {
      engine.state.value = 'summary'
      const persistence = setup()

      persistence.persist()
      await nextTick()

      expect(JSON.parse(sessionStorage.getItem('study-session')).completed).toBe(true)
    })
  })

  describe('onSeed', () => {
    test('mints a fresh session id and seeds the engine with the cards', () => {
      const uuid_spy = vi
        .spyOn(crypto, 'randomUUID')
        .mockReturnValue('22222222-0000-4000-8000-000000000000')
      const persistence = setup()
      const cards = [{ id: 1 }]

      persistence.onSeed(cards)

      expect(uuid_spy).toHaveBeenCalledOnce()
      expect(persistence.session_id.value).toBe('22222222-0000-4000-8000-000000000000')
      expect(engine.setCards).toHaveBeenCalledWith(cards)
    })

    test('mints a different id on each seed', () => {
      const persistence = setup()

      persistence.onSeed([])
      const first = persistence.session_id.value
      persistence.onSeed([])

      expect(persistence.session_id.value).not.toBe(first)
    })
  })

  describe('onRestore', () => {
    test('reuses the persisted session id without minting one', () => {
      const uuid_spy = vi.spyOn(crypto, 'randomUUID')
      const persistence = setup()

      persistence.onRestore(['raw-card'], makePersisted())

      expect(uuid_spy).not.toHaveBeenCalled()
      expect(persistence.session_id.value).toBe('sess-restored')
    })

    test('sets restored_into_summary from the persisted completed flag', () => {
      const persistence = setup()
      expect(persistence.restored_into_summary.value).toBe(false)

      persistence.onRestore(['raw-card'], makePersisted({ completed: true }))

      expect(persistence.restored_into_summary.value).toBe(true)
    })

    test('hands the raw cards and persisted card ids, results and completed flag to the engine', () => {
      const persistence = setup()

      persistence.onRestore(['raw-card'], makePersisted())

      expect(engine.restoreCards).toHaveBeenCalledWith(['raw-card'], {
        card_ids: [1, 2],
        results: [{ card_id: 1, passed: true }],
        completed: false
      })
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

    test('recovers the rewards from the raw cards, results and persisted rewards', () => {
      const persistence = setup()
      const persisted_rewards = { close_call_card_ids: [1] }

      persistence.onRestore(['raw-card'], makePersisted({ rewards: persisted_rewards }))

      expect(rewards.restore).toHaveBeenCalledWith({
        cards: ['raw-card'],
        results: [{ card_id: 1, passed: true }],
        rewards: persisted_rewards
      })
    })

    test('recovers the rewards from a snapshot written before rewards were persisted', () => {
      const persistence = setup()

      persistence.onRestore(['raw-card'], makePersisted())

      expect(rewards.restore).toHaveBeenCalledWith({
        cards: ['raw-card'],
        results: [{ card_id: 1, passed: true }],
        rewards: undefined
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
