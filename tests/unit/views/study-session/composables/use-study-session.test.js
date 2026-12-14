import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { flushPromises } from '@vue/test-utils'
import { testSteps } from '@tests/fixtures/study-session'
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

vi.mock('@/views/study-session/shell/session-engine', async (importOriginal) => {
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
      fetchBootstrap: vi.fn().mockResolvedValue({
        decks: DECKS,
        cards: CARDS,
        top_up: [],
        run: { stage: 1, tier: 0, moons: [], rounds: [] }
      }),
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
      powerUps: () => ({ equipped: [], charges: {} }),
      settled: () => Promise.resolve(),
      award: vi.fn(),
      spend: vi.fn(),
      grant: vi.fn()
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

function start(study) {
  study.dispatch({ type: 'intent', intent: { kind: 'deal' } })
  study.dispatch({ type: 'intent', intent: { kind: 'start' } })
}

function dealIn(study) {
  study.dispatch({ type: 'deal-in-done' })
  study.dispatch({ type: 'flip-in-done' })
}

function pass(study) {
  study.dispatch({ type: 'intent', intent: { kind: 'flip' } })
  study.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })
}

async function studying() {
  const made = makeStudySession()
  await flushPromises()
  start(made.study)
  dealIn(made.study)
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

describe('loadout handle', () => {
  const STEPS = testSteps([{ key: 'consolation', fortune: 0, points: 2 }])

  test('fireLoadout hands the firings to the registered loadout and returns its slots', () => {
    const { study } = makeStudySession()
    const slots = [{ fires: true }]
    const handle = { fire: vi.fn(() => slots) }
    study.handles.registerLoadout(handle)

    const fired = study.handles.fireLoadout(STEPS)

    expect(handle.fire).toHaveBeenCalledExactlyOnceWith(STEPS)
    expect(fired).toBe(slots)
  })

  test('with no loadout registered, fires no slots', () => {
    const { study } = makeStudySession()

    expect(study.handles.fireLoadout(STEPS)).toEqual([])
  })

  test('unregistering a stale loadout leaves the newer one in place', () => {
    const { study } = makeStudySession()
    const old_handle = { fire: vi.fn(() => []) }
    const new_handle = { fire: vi.fn(() => []) }
    study.handles.registerLoadout(old_handle)
    study.handles.registerLoadout(new_handle)

    study.handles.unregisterLoadout(old_handle)
    study.handles.fireLoadout(STEPS)

    expect(new_handle.fire).toHaveBeenCalledOnce()
    expect(old_handle.fire).not.toHaveBeenCalled()
  })
})

describe('score header handle', () => {
  const BANK = {
    beat: 'bank',
    from: expect.any(Object),
    to: expect.any(Object),
    steps: [],
    crosses_target: expect.any(Boolean)
  }

  function bankOf(engine) {
    return engine.getState().ui.score.bank
  }

  test('a bank play reaches the registered header', async () => {
    const { study } = await studying()
    const header = { play: vi.fn() }
    study.handles.registerScoreHeader(header)

    pass(study)

    expect(header.play).toHaveBeenCalledExactlyOnceWith(BANK)
  })

  test('a sweep play never reaches the header', async () => {
    const { study } = makeStudySession()
    const header = { play: vi.fn() }
    study.handles.registerScoreHeader(header)
    await flushPromises()

    start(study)
    dealIn(study)

    expect(header.play).not.toHaveBeenCalled()
  })

  test('the bank counts until the header reports the play done', async () => {
    const { study, engine } = await studying()
    study.handles.registerScoreHeader({ play: vi.fn() })

    pass(study)

    expect(bankOf(engine)).toBe('counting')
  })

  test('a header registering after a play receives the held play', async () => {
    const { study } = await studying()
    const header = { play: vi.fn() }

    pass(study)
    study.handles.registerScoreHeader(header)

    expect(header.play).toHaveBeenCalledExactlyOnceWith(BANK)
  })

  test('unregistering the header holds later plays', async () => {
    const { study, engine } = await studying()
    const header = { play: vi.fn() }
    study.handles.registerScoreHeader(header)
    study.handles.unregisterScoreHeader(header)

    pass(study)

    expect(header.play).not.toHaveBeenCalled()
    expect(bankOf(engine)).toBe('counting')
  })
})

describe('card score handle', () => {
  const SWEEP = { beat: 'sweep', card_id: 1, points: expect.any(Number), steps: [] }

  function arrivalOf(engine) {
    return engine.getState().ui.score.arrival
  }

  test('a sweep play reaches the registered card score once the card flips in', async () => {
    const { study } = makeStudySession()
    const card_score = { play: vi.fn() }
    study.handles.registerCardScore(card_score)
    await flushPromises()

    start(study)

    expect(card_score.play).not.toHaveBeenCalled()

    dealIn(study)

    expect(card_score.play).toHaveBeenCalledExactlyOnceWith(SWEEP)
  })

  test('a bank play never reaches the card score', async () => {
    const { study } = await studying()
    const card_score = { play: vi.fn() }
    study.handles.registerCardScore(card_score)
    card_score.play.mockClear()

    pass(study)

    expect(card_score.play).not.toHaveBeenCalled()
  })

  test('the sweep waits on the card score until it reports the play done', async () => {
    const { study, engine } = await studying()

    expect(arrivalOf(engine)).toEqual({ card_id: 1, beat: 'sweep' })

    study.dispatch({ type: 'score-swept' })

    expect(arrivalOf(engine)).toEqual({ card_id: 1, beat: 'swept' })
  })

  test('a card score registering after a play receives the held play', async () => {
    const { study } = await studying()
    const card_score = { play: vi.fn() }

    study.handles.registerCardScore(card_score)

    expect(card_score.play).toHaveBeenCalledExactlyOnceWith(SWEEP)
  })

  test('unregistering the card score holds later plays', async () => {
    const { study } = makeStudySession()
    const card_score = { play: vi.fn() }
    study.handles.registerCardScore(card_score)
    study.handles.unregisterCardScore(card_score)
    await flushPromises()

    start(study)
    dealIn(study)

    expect(card_score.play).not.toHaveBeenCalled()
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

describe('app visibility', () => {
  function setHidden(hidden) {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
    document.dispatchEvent(new Event('visibilitychange'))
  }

  afterEach(() => vi.restoreAllMocks())

  test('pauses the play clock while the app is hidden and resumes it when shown', async () => {
    const { engine } = await studying()

    setHidden(true)
    expect(engine.getState().ui.play.hidden).toBe(true)

    setHidden(false)
    expect(engine.getState().ui.play.hidden).toBe(false)
  })

  test('opens paused when the app starts hidden', () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)

    const { engine } = makeStudySession()

    expect(engine.getState().ui.play.hidden).toBe(true)
  })

  test('stops listening once the session is torn down', async () => {
    await studying()
    const removed = vi.spyOn(document, 'removeEventListener')

    unmount()
    unmount = null

    expect(removed).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
  })
})
