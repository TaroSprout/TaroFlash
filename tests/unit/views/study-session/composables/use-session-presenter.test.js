import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { withSetup } from '@tests/helpers/mount-composable'
import { useSessionPresenter } from '@/views/study-session/composables/use-session-presenter'
import { useCardStage } from '@/views/study-session/composables/card-stage'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))

function served(card_id) {
  return { card_id, result: { card_id, passed: true }, review: {}, prior: {}, save: 'saved' }
}

function live(entries = []) {
  const record = { session_id: 's1', deck_ids: [1], queue: [1, 2], phase: 'studying', entries }
  const cards = new Map([
    [1, { id: 1, deck_id: 1 }],
    [2, { id: 2, deck_id: 1 }]
  ])

  return { status: 'live', record: { ...record, sides: {} }, cards, decks: [] }
}

function fakeEngine() {
  const listeners = new Set()
  let state = live()

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
    emit(next) {
      state = next
      for (const listener of listeners) listener(next, [])
    }
  }
}

let unmount

function makePresenter() {
  const engine = fakeEngine()
  const session = vi.fn((command) => {
    if (command.type === 'grade') engine.emit(live([served(1)]))
  })
  const made = withSetup(() =>
    useSessionPresenter(engine, {
      session,
      rewarding: () => true,
      clock: { now: () => new Date('2026-03-01T12:00:00Z') }
    })
  )
  unmount = made.unmount

  return { presenter: made.result, engine, session }
}

afterEach(() => {
  unmount?.()
  unmount = null
  mockEmitSfx.mockClear()
})

describe('active card handle', () => {
  test('a fling effect reaches the registered handle', () => {
    const { presenter } = makePresenter()
    const handle = { fling: vi.fn(), el: vi.fn() }
    presenter.registerActiveCard(handle)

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

    presenter.registerActiveCard({ fling: vi.fn(), el: () => el })

    expect(presenter.activeCardEl()).toBe(el)
  })

  test('unregistering a stale handle leaves the newer one in place', () => {
    const { presenter } = makePresenter()
    const old_handle = { fling: vi.fn(), el: vi.fn() }
    const new_handle = { fling: vi.fn(), el: vi.fn() }
    presenter.registerActiveCard(old_handle)
    presenter.registerActiveCard(new_handle)

    presenter.unregisterActiveCard(old_handle)
    presenter.dispatch({ type: 'intent', intent: { kind: 'grade', grade: Rating.Good } })

    expect(new_handle.fling).toHaveBeenCalledOnce()
    expect(old_handle.fling).not.toHaveBeenCalled()
  })

  test('unregistering the current handle clears it', () => {
    const { presenter } = makePresenter()
    const handle = { fling: vi.fn(), el: vi.fn() }
    presenter.registerActiveCard(handle)

    presenter.unregisterActiveCard(handle)

    expect(presenter.activeCardEl()).toBeUndefined()
  })
})

describe('view refs', () => {
  test('follow the presenter through a handoff and play its sfx', () => {
    const { presenter } = makePresenter()

    presenter.dispatch({ type: 'fling-started', card_id: 1, grade: Rating.Good })
    presenter.dispatch({ type: 'fling-landed' })

    expect(presenter.handing_off.value).toBe(true)
    expect(presenter.preview_card.value?.id).toBe(2)
    expect(presenter.preview_side.value).toBe('front')
    expect(mockEmitSfx).toHaveBeenCalledExactlyOnceWith('nav.page-forward')
  })
})

describe('card stage adapter', () => {
  test('flingActiveCard sends a grade intent', () => {
    const { presenter } = makePresenter()
    const handle = { fling: vi.fn(), el: vi.fn() }
    presenter.registerActiveCard(handle)
    const stage = useCardStage(presenter)

    stage.flingActiveCard(Rating.Easy)

    expect(handle.fling).toHaveBeenCalledExactlyOnceWith(Rating.Easy)
  })

  test('hides the preview while an award card covers it', () => {
    const { presenter } = makePresenter()
    const stage = useCardStage(presenter)
    stage.onDragProgress(1, 0.25)

    presenter.dispatch({
      type: 'session-changed',
      session: live(),
      awards: [{ kind: 'award-hot-streak', recover: false }],
      rewarding: true,
      at: new Date('2026-03-01T12:00:00Z')
    })

    expect(stage.preview_style.value.opacity).toBe(0)
  })
})
