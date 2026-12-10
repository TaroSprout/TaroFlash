import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { provideStudySessionController } from '@/views/study-session/composables/session-controller'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'
import { studyState } from '@tests/fixtures/study-session'
import { emptySessionScore } from '@/views/study-session/session-powerups'

const { state, results, active_card } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    state: ref('studying'),
    results: ref([]),
    active_card: ref({ id: 1, deck_id: 1 })
  }
})

const { mockDispatch } = vi.hoisted(() => ({
  mockDispatch: vi.fn()
}))

const { capturedConnect, capturedPortsDeps, mockPorts, fakeEngine } = vi.hoisted(() => ({
  capturedConnect: { current: null },
  capturedPortsDeps: { current: null },
  mockPorts: { storage: {}, clock: { now: () => new Date('2026-03-01T12:00:00Z') } },
  fakeEngine: { current: null }
}))

function sessionFor(lifecycle, card) {
  if (lifecycle === 'loading') return { status: 'loading', deck_ids: [], attempt: 1, decks: [] }

  const queue = card ? [card.id] : []
  const entries = results.value.map((result) => ({
    card_id: result.card_id,
    result,
    review: {},
    prior: {},
    save: 'saved'
  }))
  const record = {
    session_id: 's1',
    deck_ids: [1],
    queue,
    phase: lifecycle,
    entries,
    score: emptySessionScore(),
    powerups: null,
    dealt: {}
  }
  const session_cards = new Map(card ? [[card.id, card]] : [])

  return { status: 'live', record, cards: session_cards, decks: [], saving: false }
}

function currentSession() {
  return sessionFor(state.value, active_card.value)
}

function setLifecycle(next) {
  state.value = next
  const session = currentSession()

  fakeEngine.current.publish(() => studyState(session))
}

function ranEffects() {
  return fakeEngine.current.ran
}

vi.mock('@/views/study-session/session-engine', async () => {
  const { step } = await import('@/views/study-session/session-machine')
  const { studyState } = await import('@tests/fixtures/study-session')

  return {
    createStudySession: (input, ports) => {
      capturedConnect.current = { deck_ids: input.deck_ids, ports }
      const listeners = new Set()
      let current = studyState(currentSession())

      function publish(next) {
        current = next(current)
        for (const listener of listeners) listener(current)
      }

      const engine = {
        ran: [],
        publish,
        getState: () => current,
        subscribe: (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        dispatch: (event) => {
          mockDispatch(event)
          const next = step(current, event, {
            at: new Date('2026-03-01T12:00:00Z'),
            powerups: { equipped: [], charges: {} }
          })
          engine.ran.push(...next.effects)
          if (next.state !== current) publish(() => next.state)
        },
        open: vi.fn(),
        dispose: vi.fn()
      }
      fakeEngine.current = engine

      return engine
    }
  }
})

vi.mock('@/views/study-session/composables/use-session-ports', () => ({
  useSessionPorts: (deps) => {
    capturedPortsDeps.current = deps
    return mockPorts
  }
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

vi.mock('@/views/study-session/deck-resolution', () => ({
  buildDeckResolution: () => ({})
}))

vi.mock('@/composables/card-prompts', () => ({
  useCardPrompts: () => ({ confirmDelete: vi.fn(), openMoveModal: vi.fn() })
}))

vi.mock('@/composables/card', () => ({
  useCardMutations: () => ({ moveCards: vi.fn() })
}))

const studyRewards = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    award: vi.fn(),
    balance: ref(null)
  }
})

vi.mock('@/views/study-session/composables/use-study-rewards', () => ({
  useStudyRewardsPort: () => ({ award: studyRewards.award }),
  usePaperclipBalance: () => studyRewards.balance,
  useRoundLoadout: () => ref([])
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))

// ── Host components so provide/inject has a component context ─────────────────

const mounted_apps = []

function makeController(overrides = {}) {
  const onClosed = vi.fn()
  let controller
  let injected

  const Child = {
    setup() {
      injected = useStudySessionContext()
      return () => null
    }
  }

  const Parent = {
    setup() {
      controller = provideStudySessionController({ deck_ids: [1, 2], onClosed, ...overrides })
      return () => h(Child)
    }
  }

  const app = createApp({ render: () => h(Parent) })
  app.mount(document.createElement('div'))
  mounted_apps.push(app)
  mockDispatch.mockClear()

  return { controller, context: controller.context, injected, onClosed, app }
}

function intend(context, intent) {
  context.dispatch({ type: 'intent', intent })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('session-controller', () => {
  beforeEach(() => {
    state.value = 'studying'
    results.value = []
    active_card.value = { id: 1, deck_id: 1 }
    mockDispatch.mockReset()
    studyRewards.award.mockClear()
    studyRewards.balance.value = null
    capturedConnect.current = null
    capturedPortsDeps.current = null
    localStorage.clear()
  })

  afterEach(() => {
    while (mounted_apps.length > 0) mounted_apps.pop().unmount()
  })

  // ── provide/inject wiring ────────────────────────────────────────────────

  test('the study-session context injects the one provideStudySessionController set up', () => {
    const { controller, injected } = makeController()

    expect(injected).toBe(controller.context)
  })

  test('useStudySessionContext throws when nothing was provided above it', () => {
    const Orphan = {
      setup() {
        useStudySessionContext()
        return () => null
      }
    }
    const app = createApp({ render: () => h(Orphan) })

    expect(() => app.mount(document.createElement('div'))).toThrow(
      'No StudySessionContext provided'
    )
  })

  describe('back while studying', () => {
    test.each(['cover', 'studying', 'summary'])('leaves the session from %s', (stage) => {
      state.value = stage
      const { context } = makeController()

      intend(context, { kind: 'back' })

      expect(mockDispatch).toHaveBeenCalledExactlyOnceWith({
        type: 'intent',
        intent: { kind: 'back' }
      })
      expect(ranEffects()).toContainEqual({ kind: 'exit' })
    })
  })

  describe('study rewards', () => {
    test('paperclip_balance is the shown paperclip balance', async () => {
      const { controller } = makeController()

      expect(controller.paperclip_balance.value).toBeNull()

      studyRewards.balance.value = 10
      await nextTick()

      expect(controller.paperclip_balance.value).toBe(10)
    })

    test('reads the session clips from the study view live', () => {
      state.value = 'loading'
      const { context } = makeController()

      expect(context.view.session_clips.value).toBeNull()

      setLifecycle('summary')

      expect(context.view.session_clips.value).toBe(0)
    })

    test('hands the study rewards port to the session ports', () => {
      const earned = { kind: 'bank-score', clips: 1 }
      makeController()

      capturedPortsDeps.current.rewards.award(earned)

      expect(studyRewards.award).toHaveBeenCalledExactlyOnceWith(earned)
    })
  })

  describe('card handoff', () => {
    test('a grade intent grades the active card through the engine', () => {
      const { context } = makeController()

      context.dispatch({ type: 'intent', intent: { kind: 'grade', grade: 3 } })

      expect(fakeEngine.current.getState().session.record.entries).toMatchObject([{ card_id: 1 }])
      expect(ranEffects()).toContainEqual(expect.objectContaining({ kind: 'save' }))
    })

    test('can_edit drops while a fling is in flight', () => {
      const { context } = makeController()

      context.dispatch({ type: 'intent', intent: { kind: 'grade', grade: 3 } })

      expect(context.view.can_edit.value).toBe(false)
    })
  })

  test('position starts studying with no overlay', () => {
    const { context } = makeController()

    expect(context.view.position.value).toEqual({
      phase: 'study',
      stage: 'studying',
      overlay: null
    })
  })

  test('the context chrome tracks the position', () => {
    const { context } = makeController()
    expect(context.chrome.screen.value.name).toBe('studying')

    intend(context, { kind: 'edit' })
    expect(context.chrome.screen.value.toolbar).toBe('flip-done')
  })

  test('startEdit opens the editor on the active card and stopEdit closes it', () => {
    const { context } = makeController()

    intend(context, { kind: 'edit' })
    expect(context.view.editing.value).toBe(true)

    intend(context, { kind: 'stop-edit' })
    expect(context.view.editing.value).toBe(false)
  })

  test('starting the session from the study context reaches the engine', () => {
    state.value = 'cover'
    const { context } = makeController()

    intend(context, { kind: 'deal' })
    intend(context, { kind: 'start' })

    expect(mockDispatch).toHaveBeenCalledTimes(2)
    expect(mockDispatch).toHaveBeenLastCalledWith({
      type: 'intent',
      intent: { kind: 'start' }
    })
    expect(fakeEngine.current.getState().session.record.phase).toBe('studying')
  })

  test('the study context reads the display side from the study view', () => {
    const { context } = makeController()

    intend(context, { kind: 'flip' })

    expect(context.view.display_side.value).toBe('back')
  })

  // ── can_edit ─────────────────────────────────────────────────────────────

  test('can_edit is true while studying with no overlay', () => {
    const { context } = makeController()
    expect(context.view.can_edit.value).toBe(true)
  })

  test('can_edit is false on the cover', () => {
    state.value = 'cover'
    const { context } = makeController()
    expect(context.view.can_edit.value).toBe(false)
  })

  test('can_edit is false while editing', () => {
    const { context } = makeController()
    intend(context, { kind: 'edit' })
    expect(context.view.can_edit.value).toBe(false)
  })

  test('the host port exit closes the session', () => {
    const { onClosed } = makeController()

    capturedPortsDeps.current.exit()

    expect(onClosed).toHaveBeenCalledOnce()
  })

  test('the exit intent exits the session through the engine', () => {
    const { context } = makeController()

    intend(context, { kind: 'exit' })

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'intent', intent: { kind: 'exit' } })
    expect(ranEffects()).toContainEqual({ kind: 'exit' })
  })

  test('opens the engine once mounted', () => {
    makeController()

    expect(fakeEngine.current.open).toHaveBeenCalledOnce()
  })

  // ── getter wiring passed to sub-composables ─────────────────────────────────

  test('connects the engine to the deck_ids option through the session ports', () => {
    makeController({ deck_ids: [10, 20] })

    expect(capturedConnect.current).toEqual({
      deck_ids: [10, 20],
      ports: expect.objectContaining(mockPorts)
    })
    expect(capturedPortsDeps.current.deck_ids).toEqual([10, 20])
  })
})
