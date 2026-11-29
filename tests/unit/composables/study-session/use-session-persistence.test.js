import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { computed, nextTick, ref } from 'vue'
import { useSessionPersistence } from '@/views/study-session/composables/use-session-persistence'
import { lifecycleOf } from '@/views/study-session/session-progress'

function makeDeps() {
  const record = ref(null)
  const store = {
    record,
    state: computed(() => (record.value ? lifecycleOf(record.value) : 'loading')),
    commit: vi.fn((transition) => {
      record.value = transition.record
    })
  }
  const content = { cards: ref(new Map()), setCards: vi.fn() }
  content.setCards.mockImplementation((cards) => {
    content.cards.value = new Map(cards.map((card) => [card.id, card]))
  })
  return {
    store,
    content,
    orderCards: vi.fn((cards) => cards),
    startingSideFor: vi.fn(() => 'front'),
    startSession: vi.fn()
  }
}

function makeRecord(overrides = {}) {
  return {
    session_id: 'sess-live',
    deck_ids: [7, 8],
    queue: [1, 2],
    phase: 'studying',
    entries: [
      { card_id: 1, result: { card_id: 1, passed: true }, review: {}, prior: {}, save: 'saved' },
      { card_id: 2, result: { card_id: 2, passed: true }, review: {}, prior: {}, save: 'pending' }
    ],
    sides: { 2: 'back' },
    closed: false,
    ...overrides
  }
}

function makePersisted(overrides = {}) {
  return {
    version: 2,
    session_id: 'sess-restored',
    deck_ids: [1],
    queue: [1, 2],
    entries: [
      { card_id: 1, result: { card_id: 1, passed: true }, review: {}, prior: {}, save: 'saved' }
    ],
    sides: {},
    closed: false,
    completed: false,
    ...overrides
  }
}

function stored() {
  return JSON.parse(sessionStorage.getItem('study-session'))
}

describe('useSessionPersistence', () => {
  let deps

  beforeEach(() => {
    sessionStorage.clear()
    deps = makeDeps()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function setup(deck_ids = [7, 8]) {
    return useSessionPersistence({ deck_ids, ...deps })
  }

  describe('persist', () => {
    test("writes the record's snapshot", async () => {
      deps.store.record.value = makeRecord()
      const persistence = setup()

      persistence.persist()
      await nextTick()

      expect(stored()).toEqual({
        version: 2,
        session_id: 'sess-live',
        deck_ids: [7, 8],
        queue: [1, 2],
        entries: [
          {
            card_id: 1,
            result: { card_id: 1, passed: true },
            review: {},
            prior: {},
            save: 'saved'
          },
          {
            card_id: 2,
            result: { card_id: 2, passed: true },
            review: {},
            prior: {},
            save: 'pending'
          }
        ],
        sides: { 2: 'back' },
        closed: false,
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
      deps.store.record.value = makeRecord({ phase: 'summary' })
      const persistence = setup()

      persistence.persist()
      await nextTick()

      expect(stored().completed).toBe(true)
    })
  })

  describe('onSeed', () => {
    test('orders the cards, loads them, and seeds a fresh session over the deck ids', () => {
      const uuid_spy = vi
        .spyOn(crypto, 'randomUUID')
        .mockReturnValue('22222222-0000-4000-8000-000000000000')
      deps.orderCards.mockImplementation((cards) => [...cards].reverse())
      const persistence = setup()

      persistence.onSeed([{ id: 1 }, { id: 2 }])

      expect(uuid_spy).toHaveBeenCalledOnce()
      expect(deps.content.setCards).toHaveBeenCalledWith([{ id: 2 }, { id: 1 }])
      expect(deps.store.record.value).toEqual({
        session_id: '22222222-0000-4000-8000-000000000000',
        deck_ids: [7, 8],
        queue: [2, 1],
        phase: 'cover',
        entries: [],
        answers: [],
        sides: {},
        closed: false
      })
    })

    test("rolls a starting side for each card in a random deck, by the card's deck", () => {
      vi.spyOn(Math, 'random').mockReturnValueOnce(0.9).mockReturnValueOnce(0.1)
      deps.startingSideFor.mockImplementation((deck_id) => (deck_id === 3 ? 'random' : 'front'))
      const persistence = setup()

      persistence.onSeed([
        { id: 1, deck_id: 3 },
        { id: 2, deck_id: 1 },
        { id: 3, deck_id: 3 }
      ])

      expect(deps.startingSideFor).toHaveBeenCalledWith(3)
      expect(deps.store.record.value.sides).toEqual({ 1: 'back', 3: 'front' })
    })

    test('mints a different id on each seed', () => {
      const persistence = setup()

      persistence.onSeed([{ id: 1 }])
      const first = deps.store.record.value.session_id
      persistence.onSeed([{ id: 1 }])

      expect(deps.store.record.value.session_id).not.toBe(first)
    })
  })

  describe('onRestore', () => {
    test('restores the snapshot over the fetched cards without minting an id', () => {
      const uuid_spy = vi.spyOn(crypto, 'randomUUID')
      const persistence = setup()

      persistence.onRestore([{ id: 1, review: {} }, { id: 2 }], makePersisted())

      expect(uuid_spy).not.toHaveBeenCalled()
      expect(deps.content.setCards).toHaveBeenCalledWith([{ id: 1, review: {} }, { id: 2 }])
      expect(deps.store.record.value).toMatchObject({
        session_id: 'sess-restored',
        deck_ids: [1],
        queue: [1, 2],
        entries: [{ card_id: 1, save: 'saved' }]
      })
    })

    test('re-serves a card whose save never confirmed at a random slot after the active one', () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.99)
      const pending = {
        card_id: 1,
        result: { card_id: 1, passed: true },
        review: {},
        prior: {},
        save: 'pending'
      }
      const persistence = setup()

      persistence.onRestore(
        [{ id: 1 }, { id: 2 }, { id: 3 }],
        makePersisted({ queue: [1, 2, 3], entries: [pending] })
      )

      expect(deps.store.record.value).toMatchObject({
        queue: [2, 3, 1],
        entries: [{ card_id: 1, save: 'failed' }]
      })
    })

    test('keeps the rolled sides of a snapshot read back from storage', () => {
      const persistence = setup()
      const persisted = JSON.parse(JSON.stringify(makePersisted({ sides: { 1: 'back' } })))

      persistence.onRestore([{ id: 1 }, { id: 2 }], persisted)

      expect(deps.store.record.value.sides[1]).toBe('back')
    })

    test('starts the session silently when the state is not summary', () => {
      const persistence = setup()

      persistence.onRestore([{ id: 1 }, { id: 2 }], makePersisted())

      expect(deps.startSession).toHaveBeenCalledWith({ silent: true })
    })

    test('does not start the session when the state lands on summary', () => {
      const persistence = setup()

      persistence.onRestore([{ id: 1 }, { id: 2 }], makePersisted({ completed: true }))

      expect(deps.store.state.value).toBe('summary')
      expect(deps.startSession).not.toHaveBeenCalled()
    })
  })
})
