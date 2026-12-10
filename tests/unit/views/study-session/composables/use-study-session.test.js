import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'
import { useStudySession } from '@/views/study-session/composables/use-study-session'

const { mockEmitSfx, engines, mockConfirmDelete, mockOpenMoveModal, mockMoveCards } = vi.hoisted(
  () => ({
    mockEmitSfx: vi.fn(),
    engines: { created: null, current: null },
    mockConfirmDelete: vi.fn(),
    mockOpenMoveModal: vi.fn(),
    mockMoveCards: vi.fn()
  })
)

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))

vi.mock('@/composables/card-prompts', () => ({
  useCardPrompts: () => ({ confirmDelete: mockConfirmDelete, openMoveModal: mockOpenMoveModal })
}))

vi.mock('@/composables/card', () => ({
  useCardMutations: () => ({ moveCards: mockMoveCards })
}))

vi.mock('@/views/study-session/session-engine', async (importOriginal) => {
  const actual = await importOriginal()

  return {
    createStudySession: (input, ports) => {
      const engine = actual.createStudySession(input, ports)
      engines.created(input, ports)
      engines.current = engine
      vi.spyOn(engine, 'dispose')

      return engine
    }
  }
})

const NOW = new Date('2026-03-01T12:00:00Z')

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

const CARDS = [1, 2].map((id) => ({ id, deck_id: 1, front_text: `front ${id}`, review: null }))

function fakePorts() {
  return {
    api: {
      fetchBootstrap: vi
        .fn()
        .mockResolvedValue({ decks: DECKS, cards: CARDS, top_up: [], run: { stage: 1, tier: 0 } }),
      fetchCards: vi.fn().mockResolvedValue([]),
      saveReview: vi.fn(() => new Promise(() => {})),
      flushDeckReviews: vi.fn(),
      closeSession: vi.fn().mockResolvedValue(undefined),
      recordRound: vi.fn().mockResolvedValue(undefined),
      saveCard: vi.fn().mockResolvedValue(undefined),
      deleteCards: vi.fn().mockResolvedValue(undefined)
    },
    storage: { read: vi.fn(), write: vi.fn(), clear: vi.fn() },
    clock: { now: () => NOW, after: vi.fn(() => () => undefined) },
    random: { next: () => 0.25, uuid: () => 's1' },
    rewards: {
      loadout: () => [],
      loadoutSettled: () => Promise.resolve(),
      charges: () => ({}),
      play: vi.fn(),
      award: vi.fn(),
      spend: vi.fn()
    },
    notices: {
      saveFailed: vi.fn(),
      loadFailed: vi.fn(),
      cardSaveFailed: vi.fn(),
      deleteFailed: vi.fn()
    },
    host: { exit: vi.fn() }
  }
}

let unmount

function makeStudySession() {
  const ports = fakePorts()
  const created = vi.fn()
  engines.created = created
  const made = withSetup(() => useStudySession([1], ports))
  unmount = made.unmount

  return { study: made.result, engine: engines.current, created, ports }
}

async function studying() {
  const made = makeStudySession()
  await flushPromises()
  made.study.dispatch({ type: 'intent', intent: { kind: 'deal' } })
  made.study.dispatch({ type: 'intent', intent: { kind: 'start' } })
  mockEmitSfx.mockClear()

  return made
}

function queueOf(engine) {
  return engine.getState().session.record.queue
}

afterEach(() => {
  unmount?.()
  unmount = null
  mockEmitSfx.mockClear()
  mockConfirmDelete.mockReset()
  mockOpenMoveModal.mockReset()
  mockMoveCards.mockReset()
})

describe('engine', () => {
  test('is created for the deck ids with the session ports', () => {
    const { created, ports } = makeStudySession()

    expect(created).toHaveBeenCalledExactlyOnceWith(
      { deck_ids: [1] },
      expect.objectContaining(ports)
    )
  })

  test('opens once the study session mounts', () => {
    const { ports } = makeStudySession()

    expect(ports.storage.read).toHaveBeenCalledOnce()
    expect(ports.api.fetchBootstrap).toHaveBeenCalledExactlyOnceWith([1])
  })

  test('is disposed with the study session', () => {
    const { engine } = makeStudySession()

    unmount()
    unmount = null

    expect(engine.dispose).toHaveBeenCalledOnce()
  })
})

describe('active card handle', () => {
  test('a fling effect reaches the registered handle', async () => {
    const { study } = await studying()
    const handle = { fling: vi.fn(), el: vi.fn() }
    study.handles.registerActiveCard(handle)

    study.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Hard } })

    expect(handle.fling).toHaveBeenCalledExactlyOnceWith(Rating.Hard)
  })

  test('a fling with no card registered is a no-op', async () => {
    const { study } = await studying()

    expect(() =>
      study.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })
    ).not.toThrow()
  })

  test("activeCardEl reads the registered handle's el()", () => {
    const { study } = makeStudySession()
    const el = document.createElement('div')

    study.handles.registerActiveCard({ fling: vi.fn(), el: () => el })

    expect(study.handles.activeCardEl()).toBe(el)
  })

  test('unregistering a stale handle leaves the newer one in place', async () => {
    const { study } = await studying()
    const old_handle = { fling: vi.fn(), el: vi.fn() }
    const new_handle = { fling: vi.fn(), el: vi.fn() }
    study.handles.registerActiveCard(old_handle)
    study.handles.registerActiveCard(new_handle)

    study.handles.unregisterActiveCard(old_handle)
    study.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })

    expect(new_handle.fling).toHaveBeenCalledOnce()
    expect(old_handle.fling).not.toHaveBeenCalled()
  })

  test('unregistering the current handle clears it', async () => {
    const { study } = await studying()
    const handle = { fling: vi.fn(), el: vi.fn() }
    study.handles.registerActiveCard(handle)

    study.handles.unregisterActiveCard(handle)

    expect(study.handles.activeCardEl()).toBeUndefined()
  })
})

describe('score header handle', () => {
  function beatOf(engine) {
    return engine.getState().ui.score.beat
  }

  test('a score play reaches the registered header', async () => {
    const { study } = makeStudySession()
    const header = { play: vi.fn() }
    study.handles.registerScoreHeader(header)
    await flushPromises()

    study.dispatch({ type: 'intent', intent: { kind: 'deal' } })
    study.dispatch({ type: 'intent', intent: { kind: 'start' } })

    expect(header.play).toHaveBeenCalledExactlyOnceWith({
      beat: 'sweep',
      card_id: expect.any(Number),
      firings: []
    })
  })

  test('the beat waits on the header until it reports the play done', async () => {
    const { study, engine } = makeStudySession()
    study.handles.registerScoreHeader({ play: vi.fn() })
    await flushPromises()

    study.dispatch({ type: 'intent', intent: { kind: 'deal' } })
    study.dispatch({ type: 'intent', intent: { kind: 'start' } })

    expect(beatOf(engine)).toBe('sweep')
  })

  test('with no header registered, a play waits for the header', async () => {
    const { study, engine } = makeStudySession()
    await flushPromises()

    study.dispatch({ type: 'intent', intent: { kind: 'deal' } })
    study.dispatch({ type: 'intent', intent: { kind: 'start' } })

    expect(beatOf(engine)).toBe('sweep')
  })

  test('a header registering after a play receives the held play', async () => {
    const { study } = makeStudySession()
    const header = { play: vi.fn() }
    await flushPromises()

    study.dispatch({ type: 'intent', intent: { kind: 'deal' } })
    study.dispatch({ type: 'intent', intent: { kind: 'start' } })
    study.handles.registerScoreHeader(header)

    expect(header.play).toHaveBeenCalledExactlyOnceWith({
      beat: 'sweep',
      card_id: expect.any(Number),
      firings: []
    })
  })

  test('unregistering the header holds later plays', async () => {
    const { study, engine } = makeStudySession()
    const header = { play: vi.fn() }
    study.handles.registerScoreHeader(header)
    study.handles.unregisterScoreHeader(header)
    await flushPromises()

    study.dispatch({ type: 'intent', intent: { kind: 'deal' } })
    study.dispatch({ type: 'intent', intent: { kind: 'start' } })

    expect(header.play).not.toHaveBeenCalled()
    expect(beatOf(engine)).toBe('sweep')
  })
})

describe('prompts', () => {
  const DELETE_ACTIVE = {
    type: 'intent',
    intent: { kind: 'delete-cards', target: { kind: 'active' } }
  }
  const MOVE_ACTIVE = {
    type: 'intent',
    intent: { kind: 'move-cards', target: { kind: 'active' } }
  }

  test('a delete asks the card confirm prompt with the card count', async () => {
    mockConfirmDelete.mockResolvedValueOnce(false)
    const { study } = await studying()

    study.dispatch(DELETE_ACTIVE)

    expect(mockConfirmDelete).toHaveBeenCalledExactlyOnceWith(1)
  })

  test('a confirmed delete deletes the card and drops it from the session', async () => {
    mockConfirmDelete.mockResolvedValueOnce(true)
    const { study, engine, ports } = await studying()

    study.dispatch(DELETE_ACTIVE)
    await flushPromises()

    expect(ports.api.deleteCards).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ id: 1 })
    ])
    expect(queueOf(engine)).toEqual([2])
  })

  test('a move opens the move modal with the cards, count, and current deck', async () => {
    mockOpenMoveModal.mockResolvedValueOnce(undefined)
    const { study } = await studying()

    study.dispatch(MOVE_ACTIVE)

    expect(mockOpenMoveModal).toHaveBeenCalledExactlyOnceWith(
      [expect.objectContaining({ id: 1, deck_id: 1 })],
      1,
      1,
      expect.any(Function)
    )
  })

  test('the move modal moves the cards out of their source decks', async () => {
    mockOpenMoveModal.mockResolvedValueOnce(undefined)
    mockMoveCards.mockResolvedValueOnce(undefined)
    const { study } = await studying()
    study.dispatch(MOVE_ACTIVE)
    const move = mockOpenMoveModal.mock.calls[0][3]

    await move(9)

    expect(mockMoveCards).toHaveBeenCalledExactlyOnceWith({
      target_deck_id: 9,
      card_ids: [1],
      source_deck_ids: [1]
    })
  })

  test('a rejected move reaches the move modal', async () => {
    mockOpenMoveModal.mockResolvedValueOnce(undefined)
    mockMoveCards.mockRejectedValueOnce(new Error('boom'))
    const { study } = await studying()
    study.dispatch(MOVE_ACTIVE)
    const move = mockOpenMoveModal.mock.calls[0][3]

    await expect(move(9)).rejects.toThrow('boom')
  })

  test('a card moved to another deck leaves the session', async () => {
    mockOpenMoveModal.mockResolvedValueOnce({ deck_id: 9 })
    const { study, engine } = await studying()

    study.dispatch(MOVE_ACTIVE)
    await flushPromises()

    expect(queueOf(engine)).toEqual([2])
  })
})

describe('view refs', () => {
  test('follow the study session through a handoff and play its sfx', async () => {
    const { study } = await studying()

    study.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })
    study.dispatch({ type: 'fling-landed' })

    expect(study.view.handing_off.value).toBe(true)
    expect(study.view.preview_card.value?.id).toBe(2)
    expect(study.view.preview_side.value).toBe('front')
    expect(mockEmitSfx).toHaveBeenCalledExactlyOnceWith('nav.page-forward')
  })

  test('priming a grade shows on the primed view', async () => {
    const { study } = await studying()

    study.dispatch({ type: 'grade-primed', grade: Rating.Good })

    expect(study.view.primed.value).toBe(Rating.Good)
  })
})
