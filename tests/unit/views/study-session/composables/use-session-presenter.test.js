import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'
import { useSessionPresenter } from '@/views/study-session/composables/use-session-presenter'

const { mockEmitSfx, engineFactory, mockConfirmDelete, mockOpenMoveModal, mockMoveCards } =
  vi.hoisted(() => ({
    mockEmitSfx: vi.fn(),
    engineFactory: { current: null },
    mockConfirmDelete: vi.fn(),
    mockOpenMoveModal: vi.fn(),
    mockMoveCards: vi.fn()
  }))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))

vi.mock('@/composables/card-prompts', () => ({
  useCardPrompts: () => ({ confirmDelete: mockConfirmDelete, openMoveModal: mockOpenMoveModal })
}))

vi.mock('@/composables/card', () => ({
  useCardMutations: () => ({ moveCards: mockMoveCards })
}))

vi.mock('@/views/study-session/session-engine', () => ({
  createStudySession: (input, ports) => engineFactory.current(input, ports)
}))

function served(card_id) {
  return { card_id, result: { card_id, passed: true }, review: {}, prior: {}, save: 'saved' }
}

function live(entries = []) {
  const record = {
    session_id: 's1',
    deck_ids: [1],
    queue: [1, 2],
    phase: 'studying',
    entries,
    answers: []
  }
  const cards = new Map([
    [1, { id: 1, deck_id: 1 }],
    [2, { id: 2, deck_id: 1 }]
  ])

  return { status: 'live', record: { ...record, sides: {} }, cards, decks: [] }
}

function fakeEngine() {
  const listeners = new Set()
  let state = live()

  const engine = {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
    emit(next) {
      state = next
      for (const listener of listeners) listener(next, [])
    },
    dispatch: vi.fn((command) => {
      if (command.type === 'grade') engine.emit(live([served(1)]))
    }),
    dispose: vi.fn()
  }

  return engine
}

const PORTS = { clock: { now: () => new Date('2026-03-01T12:00:00Z') } }

let unmount

function makePresenter() {
  const engine = fakeEngine()
  const created = vi.fn(() => engine)
  engineFactory.current = created
  const made = withSetup(() => useSessionPresenter([1], PORTS, () => true))
  unmount = made.unmount

  return { presenter: made.result, engine, created }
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
    const { created } = makePresenter()

    expect(created).toHaveBeenCalledExactlyOnceWith({ deck_ids: [1] }, PORTS)
  })

  test('opens once the presenter mounts', () => {
    const { engine } = makePresenter()

    expect(engine.dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'open' })
  })

  test('is disposed with the presenter', () => {
    const { engine } = makePresenter()

    unmount()
    unmount = null

    expect(engine.dispose).toHaveBeenCalledOnce()
  })
})

describe('active card handle', () => {
  test('a fling effect reaches the registered handle', () => {
    const { presenter } = makePresenter()
    const handle = { fling: vi.fn(), el: vi.fn() }
    presenter.handles.registerActiveCard(handle)

    presenter.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Hard } })

    expect(handle.fling).toHaveBeenCalledExactlyOnceWith(Rating.Hard)
  })

  test('a fling with no card registered is a no-op', () => {
    const { presenter } = makePresenter()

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

  test('unregistering a stale handle leaves the newer one in place', () => {
    const { presenter } = makePresenter()
    const old_handle = { fling: vi.fn(), el: vi.fn() }
    const new_handle = { fling: vi.fn(), el: vi.fn() }
    presenter.handles.registerActiveCard(old_handle)
    presenter.handles.registerActiveCard(new_handle)

    presenter.handles.unregisterActiveCard(old_handle)
    presenter.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })

    expect(new_handle.fling).toHaveBeenCalledOnce()
    expect(old_handle.fling).not.toHaveBeenCalled()
  })

  test('unregistering the current handle clears it', () => {
    const { presenter } = makePresenter()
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

  test('a delete asks the card confirm prompt with the card count', () => {
    mockConfirmDelete.mockResolvedValueOnce(false)
    const { presenter } = makePresenter()

    presenter.dispatch(DELETE_ACTIVE)

    expect(mockConfirmDelete).toHaveBeenCalledExactlyOnceWith(1)
  })

  test('a confirmed delete reaches the engine as a delete-cards command', async () => {
    mockConfirmDelete.mockResolvedValueOnce(true)
    const { presenter, engine } = makePresenter()

    presenter.dispatch(DELETE_ACTIVE)
    await flushPromises()

    expect(engine.dispatch).toHaveBeenCalledWith({ type: 'delete-cards', card_ids: [1] })
  })

  test('a move opens the move modal with the cards, count, and current deck', () => {
    mockOpenMoveModal.mockResolvedValueOnce(undefined)
    const { presenter } = makePresenter()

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
    const { presenter } = makePresenter()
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
    const { presenter } = makePresenter()
    presenter.dispatch(MOVE_ACTIVE)
    const move = mockOpenMoveModal.mock.calls[0][3]

    await expect(move(9)).rejects.toThrow('boom')
  })

  test('a card moved to another deck leaves the session', async () => {
    mockOpenMoveModal.mockResolvedValueOnce({ deck_id: 9 })
    const { presenter, engine } = makePresenter()

    presenter.dispatch(MOVE_ACTIVE)
    await flushPromises()

    expect(engine.dispatch).toHaveBeenCalledWith({ type: 'card-removed', card_id: 1 })
  })
})

describe('view refs', () => {
  test('follow the presenter through a handoff and play its sfx', () => {
    const { presenter } = makePresenter()

    presenter.dispatch({ type: 'fling-started', card_id: 1, grade: Rating.Good })
    presenter.dispatch({ type: 'fling-landed' })

    expect(presenter.view.handing_off.value).toBe(true)
    expect(presenter.view.preview_card.value?.id).toBe(2)
    expect(presenter.view.preview_side.value).toBe('front')
    expect(mockEmitSfx).toHaveBeenCalledExactlyOnceWith('nav.page-forward')
  })

  test('priming a grade reuses the rating preview', () => {
    const { presenter } = makePresenter()
    const before = presenter.view.rating_preview.value

    presenter.dispatch({ type: 'grade-primed', grade: Rating.Easy })

    expect(presenter.view.primed.value).toBe(Rating.Easy)
    expect(before).toBeDefined()
    expect(presenter.view.rating_preview.value).toBe(before)
  })
})
