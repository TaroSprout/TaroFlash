import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'
import { useSessionPresenter } from '@/views/study-session/composables/use-session-presenter'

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
      fetchBootstrap: vi.fn().mockResolvedValue({ decks: DECKS, cards: CARDS }),
      fetchCards: vi.fn().mockResolvedValue([]),
      saveReview: vi.fn(() => new Promise(() => {})),
      flushDeckReviews: vi.fn(),
      closeSession: vi.fn().mockResolvedValue(undefined),
      saveCard: vi.fn().mockResolvedValue(undefined),
      deleteCards: vi.fn().mockResolvedValue(undefined)
    },
    storage: { read: vi.fn(), write: vi.fn(), clear: vi.fn() },
    clock: { now: () => NOW, after: vi.fn(() => () => undefined) },
    random: { next: () => 0.25, uuid: () => 's1' },
    prefs: { ordering: () => 'sequential' },
    rewards: { enabled: () => false, award: vi.fn() },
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

function makePresenter() {
  const ports = fakePorts()
  const created = vi.fn()
  engines.created = created
  const made = withSetup(() => useSessionPresenter([1], ports))
  unmount = made.unmount

  return { presenter: made.result, engine: engines.current, created, ports }
}

async function studying() {
  const made = makePresenter()
  await flushPromises()
  made.presenter.dispatch({ type: 'intent', intent: { kind: 'start' } })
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
    const { created, ports } = makePresenter()

    expect(created).toHaveBeenCalledExactlyOnceWith(
      { deck_ids: [1] },
      expect.objectContaining(ports)
    )
  })

  test('opens once the presenter mounts', () => {
    const { ports } = makePresenter()

    expect(ports.storage.read).toHaveBeenCalledOnce()
    expect(ports.api.fetchBootstrap).toHaveBeenCalledExactlyOnceWith([1])
  })

  test('is disposed with the presenter', () => {
    const { engine } = makePresenter()

    unmount()
    unmount = null

    expect(engine.dispose).toHaveBeenCalledOnce()
  })
})

describe('active card handle', () => {
  test('a fling effect reaches the registered handle', async () => {
    const { presenter } = await studying()
    const handle = { fling: vi.fn(), el: vi.fn() }
    presenter.handles.registerActiveCard(handle)

    presenter.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Hard } })

    expect(handle.fling).toHaveBeenCalledExactlyOnceWith(Rating.Hard)
  })

  test('a fling with no card registered is a no-op', async () => {
    const { presenter } = await studying()

    expect(() =>
      presenter.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })
    ).not.toThrow()
  })

  test("activeCardEl reads the registered handle's el()", () => {
    const { presenter } = makePresenter()
    const el = document.createElement('div')

    presenter.handles.registerActiveCard({ fling: vi.fn(), el: () => el })

    expect(presenter.handles.activeCardEl()).toBe(el)
  })

  test('unregistering a stale handle leaves the newer one in place', async () => {
    const { presenter } = await studying()
    const old_handle = { fling: vi.fn(), el: vi.fn() }
    const new_handle = { fling: vi.fn(), el: vi.fn() }
    presenter.handles.registerActiveCard(old_handle)
    presenter.handles.registerActiveCard(new_handle)

    presenter.handles.unregisterActiveCard(old_handle)
    presenter.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })

    expect(new_handle.fling).toHaveBeenCalledOnce()
    expect(old_handle.fling).not.toHaveBeenCalled()
  })

  test('unregistering the current handle clears it', async () => {
    const { presenter } = await studying()
    const handle = { fling: vi.fn(), el: vi.fn() }
    presenter.handles.registerActiveCard(handle)

    presenter.handles.unregisterActiveCard(handle)

    expect(presenter.handles.activeCardEl()).toBeUndefined()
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
    const { presenter } = await studying()

    presenter.dispatch(DELETE_ACTIVE)

    expect(mockConfirmDelete).toHaveBeenCalledExactlyOnceWith(1)
  })

  test('a confirmed delete deletes the card and drops it from the session', async () => {
    mockConfirmDelete.mockResolvedValueOnce(true)
    const { presenter, engine, ports } = await studying()

    presenter.dispatch(DELETE_ACTIVE)
    await flushPromises()

    expect(ports.api.deleteCards).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ id: 1 })
    ])
    expect(queueOf(engine)).toEqual([2])
  })

  test('a move opens the move modal with the cards, count, and current deck', async () => {
    mockOpenMoveModal.mockResolvedValueOnce(undefined)
    const { presenter } = await studying()

    presenter.dispatch(MOVE_ACTIVE)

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
    const { presenter } = await studying()
    presenter.dispatch(MOVE_ACTIVE)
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
    const { presenter } = await studying()
    presenter.dispatch(MOVE_ACTIVE)
    const move = mockOpenMoveModal.mock.calls[0][3]

    await expect(move(9)).rejects.toThrow('boom')
  })

  test('a card moved to another deck leaves the session', async () => {
    mockOpenMoveModal.mockResolvedValueOnce({ deck_id: 9 })
    const { presenter, engine } = await studying()

    presenter.dispatch(MOVE_ACTIVE)
    await flushPromises()

    expect(queueOf(engine)).toEqual([2])
  })
})

describe('view refs', () => {
  test('follow the presenter through a handoff and play its sfx', async () => {
    const { presenter } = await studying()

    presenter.dispatch({ type: 'fling-started', card_id: 1, grade: Rating.Good })
    presenter.dispatch({ type: 'fling-landed' })

    expect(presenter.view.handing_off.value).toBe(true)
    expect(presenter.view.preview_card.value?.id).toBe(2)
    expect(presenter.view.preview_side.value).toBe('front')
    expect(mockEmitSfx).toHaveBeenCalledExactlyOnceWith('nav.page-forward')
  })

  test('priming a grade reuses the rating preview', async () => {
    const { presenter } = await studying()
    const before = presenter.view.rating_preview.value

    presenter.dispatch({ type: 'grade-primed', grade: Rating.Easy })

    expect(presenter.view.primed.value).toBe(Rating.Easy)
    expect(before).toBeDefined()
    expect(presenter.view.rating_preview.value).toBe(before)
  })
})
