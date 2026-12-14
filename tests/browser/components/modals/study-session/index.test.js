import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h, nextTick, ref } from 'vue'
import { StudySessionView } from '@tests/support/views/study-session/study-session-view.js'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { dialogCardPlacement } from '@/overlay/placement/dialog-card'
import { motionStoreStub } from '@tests/fixtures/motion'
import { nextFrames } from '@tests/helpers/settle'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { slotStub } from '@tests/helpers/slot-stub'
import { PayoutScore } from '@tests/support/views/study-session/sections/session-payout/payout-score/payout-score.js'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe.js'
import { testOutcome } from '@tests/fixtures/study-session'
import { cameFromOn } from '@/views/study-session/machine/session-screen'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))
// DialogCard claims the status bar text; stubbed so it doesn't need the theme store.
vi.mock('@/composables/ui/theme-status-bar-text', () => ({ useThemeStatusBarText: vi.fn() }))

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const { mockEmitSfx, mockEmitStudySfx } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockEmitStudySfx: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitStudySfx: mockEmitStudySfx,
  emitHoverSfx: vi.fn()
}))

// Deterministic replacement for the real GSAP-driven pane transition — the
// real one delays `onStart` (and the jingle it triggers) by 150ms, which
// `nextFrame`'s 2x rAF never reaches. Mirrors dialog-card-pager.test.js.
const { mockSessionPaneEnter, mockSessionPaneLeave } = vi.hoisted(() => {
  const landed = () => ({ then: (cb) => Promise.resolve().then(cb), eventCallback: () => {} })

  return {
    mockSessionPaneEnter: vi.fn((options) => () => {
      options?.onStart?.()
      return landed()
    }),
    mockSessionPaneLeave: vi.fn(() => landed())
  }
})

vi.mock('@/utils/animations/session-pane', () => ({
  sessionPaneEnter: mockSessionPaneEnter,
  sessionPaneLeave: mockSessionPaneLeave
}))

// Mock the session controller entirely — index.vue's own responsibility is the
// shell (header slots + phase/page switch), not the FSRS session itself. The
// controller's own orchestration is unit-tested directly elsewhere.
const {
  position_ref,
  came_from_ref,
  can_edit_ref,
  session_decks_ref,
  editing_ref,
  cards_ref,
  session_score_ref,
  round_target_ref,
  round_outcome_ref,
  payout_beat_ref,
  mockBack,
  mockDismiss,
  mockStartSession,
  mockStartEdit,
  mockStopEdit,
  mockFlip,
  mockExit,
  controllerMock,
  capturedControllerOptions
} = await vi.hoisted(async () => {
  const { ref } = await import('vue')

  const position_ref = ref({ phase: 'study', stage: 'studying', overlay: null })
  const came_from_ref = ref(null)
  const can_edit_ref = ref(true)
  const session_decks_ref = ref([{ id: 1, title: 'My Deck' }])
  const editing_ref = ref(false)
  const cards_ref = ref([])
  const session_score_ref = ref(null)
  const round_target_ref = ref(null)
  const round_outcome_ref = ref(null)
  const payout_beat_ref = ref('deal')
  const mockBack = vi.fn()
  const mockDismiss = vi.fn()
  const mockStartSession = vi.fn()
  const mockStartEdit = vi.fn()
  const mockStopEdit = vi.fn()
  const mockFlip = vi.fn()
  const captured_options = { current: null }
  const mockExit = vi.fn(() => captured_options.current.onClosed())

  const intent_mocks = {
    edit: mockStartEdit,
    'stop-edit': mockStopEdit,
    back: mockBack,
    dismiss: mockDismiss,
    start: mockStartSession,
    exit: mockExit,
    flip: mockFlip
  }
  const mockDispatch = vi.fn((input) => {
    if (input.type !== 'intent') return

    intent_mocks[input.intent.kind]?.()
  })

  const controllerMock = {
    context: {
      view: {
        position: position_ref,
        came_from: came_from_ref,
        can_edit: can_edit_ref,
        editing: editing_ref,
        decks: session_decks_ref,
        cards: cards_ref,
        payout_beat: payout_beat_ref,
        round_outcome: round_outcome_ref,
        session_score: session_score_ref,
        score_beat: ref({ bank: 'still', shown: { points: 0, fortune: 1 }, arrival: null }),
        round_target: round_target_ref,
        arrival_preview: ref(null),
        session_loadout: ref([]),
        round_loadout: ref([]),
        hand_charges: ref({}),
        hand_playable: ref({}),
        pending_choice: ref(null),
        loading: ref(false),
        can_start: ref(true)
      },
      dispatch: mockDispatch,
      handles: {
        registerScoreHeader: vi.fn(),
        unregisterScoreHeader: vi.fn(),
        registerPayoutScore: vi.fn(),
        unregisterPayoutScore: vi.fn(),
        sweepPayoutScore: vi.fn(() => Promise.resolve()),
        cancelPayoutScore: vi.fn()
      }
    }
  }

  return {
    position_ref,
    came_from_ref,
    can_edit_ref,
    session_decks_ref,
    editing_ref,
    cards_ref,
    session_score_ref,
    round_target_ref,
    round_outcome_ref,
    payout_beat_ref,
    mockBack,
    mockDismiss,
    mockStartSession,
    mockStartEdit,
    mockStopEdit,
    mockFlip,
    controllerMock,
    mockExit,
    capturedControllerOptions: captured_options
  }
})

vi.mock('@/views/study-session/composables/session-controller', async () => {
  const { useSessionChrome } = await import('@/views/study-session/composables/session-page')

  return {
    provideStudySessionController: (options) => {
      capturedControllerOptions.current = options
      controllerMock.context.chrome = useSessionChrome(position_ref, came_from_ref)
      return controllerMock
    }
  }
})

vi.mock('@/views/study-session/composables/study-session-context', () => ({
  useStudySessionContext: () => controllerMock.context
}))

// ── Stubs ─────────────────────────────────────────────────────────────────────

const SessionRoundStub = defineComponent({
  name: 'SessionRound',
  setup: () => slotStub('session-round-stub')
})

const SessionStudyingStub = defineComponent({
  name: 'SessionStudying',
  setup: () => slotStub('session-studying-stub')
})

const SessionPayoutStub = defineComponent({
  name: 'SessionPayout',
  props: ['bonuses', 'beat'],
  emits: ['dealt', 'cash-out'],
  setup(_props, { emit }) {
    return () =>
      h('div', { 'data-testid': 'session-payout-stub' }, [
        h('button', { 'data-testid': 'payout-dealt-btn', onClick: () => emit('dealt') }),
        h('button', { 'data-testid': 'payout-cash-out-btn', onClick: () => emit('cash-out') })
      ])
  }
})

// ── Helpers ───────────────────────────────────────────────────────────────────

let captured_veto

function requestVetoClose() {
  return captured_veto?.()
}

function makeWrapper({ close = vi.fn(), deck_ids = [1], real_transition = false } = {}) {
  captured_veto = undefined

  return {
    close,
    deck_ids,
    requestVetoClose: () => captured_veto?.(),
    wrapper: StudySessionView.mount({
      props: { deck_ids },
      global: {
        stubs: {
          SessionRound: SessionRoundStub,
          SessionStudying: SessionStudyingStub,
          SessionPayout: SessionPayoutStub,
          HandPouchButton: true,
          ...(real_transition ? { transition: false } : {})
        },
        provide: {
          [OVERLAY_CONTEXT_KEY]: {
            placement: ref('center'),
            placement_option: ref(dialogCardPlacement('lg')),
            close,
            dismiss: vi.fn(),
            onCloseRequest: (fn) => {
              captured_veto = fn
            },
            entered: Promise.resolve()
          }
        }
      },
      attachTo: document.body
    })
  }
}

function studyAt(stage, overlay = null) {
  return { phase: 'study', stage, overlay }
}

async function moveTo(position) {
  came_from_ref.value = cameFromOn(came_from_ref.value, position_ref.value, position)
  position_ref.value = position
  await nextTick()
  await nextFrames()
}

async function finishSession() {
  await moveTo({ phase: 'summary' })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('StudySession (index.vue)', () => {
  afterEach(() => {
    removeOverlayLayers()
  })

  beforeEach(() => {
    mountOverlayLayers()
    setActivePinia(createPinia())
    mockEmitSfx.mockReset()
    mockEmitStudySfx.mockClear()
    mockExit.mockClear()
    for (const mock of [
      mockBack,
      mockDismiss,
      mockStartSession,
      mockStartEdit,
      mockStopEdit,
      mockFlip
    ]) {
      mock.mockClear()
    }
    position_ref.value = studyAt('studying')
    came_from_ref.value = null
    can_edit_ref.value = true
    session_decks_ref.value = [{ id: 1, title: 'My Deck' }]
    editing_ref.value = false
    cards_ref.value = []
    session_score_ref.value = null
    round_target_ref.value = null
    round_outcome_ref.value = null
    payout_beat_ref.value = 'deal'
    capturedControllerOptions.current = null
    captured_veto = undefined
  })

  // ── Initial phase: studying ────────────────────────────────────────────────

  test('renders session-studying in studying phase', () => {
    const { wrapper } = makeWrapper()
    expect(SlotProbe.in(wrapper, 'session-studying-stub').exists).toBe(true)
    expect(SlotProbe.in(wrapper, 'session-payout-stub').exists).toBe(false)
  })

  // ── deck_ids wiring ────────────────────────────────────────────

  test('passes the deck_ids prop straight through to provideStudySessionController', () => {
    makeWrapper({ deck_ids: [4, 5] })
    expect(capturedControllerOptions.current.deck_ids).toEqual([4, 5])
  })

  describe('header-start nav', () => {
    test('renders "close" on the cover', () => {
      position_ref.value = studyAt('cover')
      const { wrapper } = makeWrapper()
      expect(wrapper.header_nav.close.exists()).toBe(true)
    })

    test('renders the stop button and no close or back while studying', () => {
      const { wrapper } = makeWrapper()

      expect(wrapper.header_nav.stop.exists()).toBe(true)
      expect(wrapper.header_nav.close.exists()).toBe(false)
      expect(wrapper.header_nav.back.exists()).toBe(false)
    })

    test('swaps the stop button for close on the payout', async () => {
      const { wrapper } = makeWrapper()

      await finishSession()

      await vi.waitFor(() => expect(wrapper.header_nav.stop.exists()).toBe(false))
      expect(wrapper.header_nav.close.exists()).toBe(true)
    })
  })

  test('the stop button is absent on the cover', () => {
    position_ref.value = studyAt('cover')
    const { wrapper } = makeWrapper()

    expect(wrapper.header_nav.stop.exists()).toBe(false)
  })

  test('the stop button calls back — never exits directly', async () => {
    const { wrapper, close } = makeWrapper()

    await wrapper.header_nav.stop.trigger('click')

    expect(mockBack).toHaveBeenCalledOnce()
    expect(mockDismiss).not.toHaveBeenCalled()
    expect(mockExit).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })

  describe('toolbar', () => {
    test('studying: shows no flip/done footer', () => {
      const { wrapper } = makeWrapper()

      expect(wrapper.flip_done_footer.root.exists()).toBe(false)
    })

    test('studying + editing: shows the flip/done footer, wired to the flip and stop-edit intents', async () => {
      const { wrapper } = makeWrapper()
      await moveTo(studyAt('studying', { kind: 'edit', card_id: 1 }))

      expect(wrapper.flip_done_footer.root.exists()).toBe(true)

      await wrapper.flip_done_footer.flip.trigger('click')
      expect(mockFlip).toHaveBeenCalledOnce()

      await wrapper.flip_done_footer.done.trigger('click')
      expect(mockStopEdit).toHaveBeenCalledOnce()
    })
  })

  describe('header nav button', () => {
    test.each([
      ['the cover', 'close', () => moveTo(studyAt('cover'))],
      ['the hand', 'back', () => moveTo(studyAt('hand'))]
    ])('on %s, the %s button calls back — never exits directly', async (_page, mode, go) => {
      const { wrapper, close } = makeWrapper()
      await go()

      await wrapper.header_button(mode).trigger('click')

      expect(mockBack).toHaveBeenCalledOnce()
      expect(mockDismiss).not.toHaveBeenCalled()
      expect(mockExit).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })
  })

  describe('useModalRequestClose (backdrop/esc)', () => {
    test.each([
      ['studying', () => moveTo(studyAt('studying'))],
      ['the payout', () => finishSession()]
    ])('on %s, calls dismiss and vetoes the close', async (_page, go) => {
      const { close } = makeWrapper()
      await go()

      const result = requestVetoClose()

      expect(result).toBe(false)
      expect(mockDismiss).toHaveBeenCalledOnce()
      expect(mockBack).not.toHaveBeenCalled()
      expect(close).not.toHaveBeenCalled()
    })
  })

  test('state === "summary" switches phase to the payout page first', async () => {
    const { wrapper } = makeWrapper()

    await finishSession()

    expect(SlotProbe.in(wrapper, 'session-payout-stub').exists).toBe(true)
    expect(SlotProbe.in(wrapper, 'session-studying-stub').exists).toBe(false)
  })

  test('the round bonuses and payout beat are forwarded to session-payout', async () => {
    const { wrapper } = makeWrapper()
    const bonuses = [
      { key: 'study.round_cleared', clips: 10 },
      { key: 'study.score_ladder', clips: 2, reach: 1.1 }
    ]
    round_outcome_ref.value = testOutcome({ bonuses })
    payout_beat_ref.value = 'rest'

    await finishSession()

    expect(wrapper.payout_component.props()).toEqual({ bonuses, beat: 'rest' })
  })

  test('the header tallies the session score against the round target on the payout', async () => {
    const { wrapper } = makeWrapper()
    const score = { points: 900, fortune: 1.5 }
    session_score_ref.value = score
    round_target_ref.value = 1000
    round_outcome_ref.value = testOutcome({ score, target: 1000 })
    payout_beat_ref.value = 'rest'

    await finishSession()

    await vi.waitFor(() => expect(new PayoutScore(wrapper.header).tally.points.text()).toBe('900'))
    expect(controllerMock.context.handles.registerPayoutScore).toHaveBeenCalled()
  })

  test('the payout dealt event dispatches payout-dealt', async () => {
    const { wrapper } = makeWrapper()
    await finishSession()

    await SlotProbe.in(wrapper, 'payout-dealt-btn').trigger('click')

    expect(controllerMock.context.dispatch).toHaveBeenCalledWith({ type: 'payout-dealt' })
  })

  test('the payout cash-out event intends a cash out without closing', async () => {
    const { wrapper, close } = makeWrapper()
    await finishSession()

    await SlotProbe.in(wrapper, 'payout-cash-out-btn').trigger('click')

    expect(controllerMock.context.dispatch).toHaveBeenCalledWith({
      type: 'intent',
      intent: { kind: 'cash-out' }
    })
    expect(close).not.toHaveBeenCalled()
  })

  test.each(['loading', 'cover'])('the %s stage renders the round page, not studying', (stage) => {
    position_ref.value = studyAt(stage)
    const { wrapper } = makeWrapper()

    expect(SlotProbe.in(wrapper, 'session-round-stub').exists).toBe(true)
    expect(SlotProbe.in(wrapper, 'session-studying-stub').exists).toBe(false)
  })

  test('shows no title while studying', () => {
    const { wrapper } = makeWrapper()
    expect(wrapper.header.title.exists()).toBe(false)
  })

  // ── emitStudySfx fires in pane enter's onStart, not at phase-flip ─

  test('session.complete sfx is NOT emitted directly when state flips to summary', async () => {
    const { wrapper } = makeWrapper()

    await finishSession()

    expect(SlotProbe.in(wrapper, 'session-payout-stub').exists).toBe(true)
    expect(mockEmitStudySfx).not.toHaveBeenCalledWith('session.complete')
  })

  // ── Jingle fires only on first summary entry ─────────────────

  test('a non-summary page (studying) plays its own light click, not the jingle', async () => {
    makeWrapper({ real_transition: true })
    await moveTo(studyAt('cover'))
    mockEmitSfx.mockClear()

    await moveTo(studyAt('studying'))

    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('ui.press'))
    expect(mockEmitSfx).not.toHaveBeenCalledWith('session.complete')
  })

  test('the arrival at the payout plays the jingle as the payout pops in', async () => {
    makeWrapper({ real_transition: true })
    mockSessionPaneEnter.mockClear()

    await finishSession()

    await vi.waitFor(() => expect(mockEmitSfx).toHaveBeenCalledWith('session.complete'))
    expect(mockSessionPaneEnter).not.toHaveBeenCalledWith(
      expect.objectContaining({ instant: true })
    )
  })

  describe('payout stage', () => {
    test('the header is visible and the toolbar hidden and inert while studying', () => {
      const { wrapper } = makeWrapper()

      const header = wrapper.header.root
      const toolbar = wrapper.toolbar
      expect(header.isVisible()).toBe(true)
      expect(header.attributes('inert')).toBeUndefined()
      expect(toolbar.isVisible()).toBe(false)
      expect(toolbar.attributes('inert')).toBeDefined()
    })

    test('the toolbar is visible on the round page', () => {
      position_ref.value = studyAt('cover')
      const { wrapper } = makeWrapper()

      const toolbar = wrapper.toolbar
      expect(toolbar.isVisible()).toBe(true)
      expect(toolbar.attributes('inert')).toBeUndefined()
    })

    test('the header stays shown and the toolbar hidden and inert during the payout', async () => {
      const { wrapper } = makeWrapper()

      await finishSession()

      const header = wrapper.header.root
      const toolbar = wrapper.toolbar
      expect(header.isVisible()).toBe(true)
      expect(header.attributes('inert')).toBeUndefined()
      expect(toolbar.isVisible()).toBe(false)
      expect(toolbar.attributes('inert')).toBeDefined()
    })

    test('the header holds the payout score in place of the title', async () => {
      const { wrapper } = makeWrapper()

      await finishSession()

      await vi.waitFor(() =>
        expect(SlotProbe.in(wrapper, 'session-header__payout-score').exists).toBe(true)
      )
    })

    test('the payout renders in its own stage, not in the outlet', async () => {
      const { wrapper } = makeWrapper()

      await finishSession()

      expect(SlotProbe.in(wrapper.payout_stage, 'session-payout-stub').exists).toBe(true)
      expect(SlotProbe.in(wrapper.outlet, 'session-payout-stub').exists).toBe(false)
    })

    test('the payout stage is empty outside the payout', () => {
      const { wrapper } = makeWrapper()

      expect(SlotProbe.in(wrapper.payout_stage, 'session-payout-stub').exists).toBe(false)
    })

    test('neither the payout stage nor the outlet uses a pager; each swaps itself', () => {
      const { wrapper } = makeWrapper()

      expect(wrapper.pagers).toHaveLength(0)
      expect(SlotProbe.in(wrapper.outlet, 'session-studying-stub').exists).toBe(true)
    })
  })

  describe('the outlet pane swap', () => {
    function dealtIn() {
      return controllerMock.context.dispatch.mock.calls.filter(
        ([input]) => input.type === 'deal-in-done'
      )
    }

    beforeEach(() => {
      controllerMock.context.dispatch.mockClear()
      mockSessionPaneEnter.mockClear()
    })

    test('pops the studying pane in with no delay, then reports the deal-in done', async () => {
      makeWrapper({ real_transition: true })
      await moveTo(studyAt('cover'))
      controllerMock.context.dispatch.mockClear()

      await moveTo(studyAt('studying'))

      expect(mockSessionPaneEnter).toHaveBeenCalledWith(expect.objectContaining({ instant: true }))
      await vi.waitFor(() => expect(dealtIn().length).toBeGreaterThan(0))
    })

    test('deals the studying pane in from the hand, then reports the deal-in done', async () => {
      makeWrapper({ real_transition: true })
      await moveTo(studyAt('hand'))
      mockSessionPaneEnter.mockClear()
      controllerMock.context.dispatch.mockClear()

      await moveTo(studyAt('studying'))

      await vi.waitFor(() => expect(dealtIn().length).toBeGreaterThan(0))
      expect(mockSessionPaneEnter).not.toHaveBeenCalled()
    })

    test('deals the studying pane in when the hand was dealt from the round page', async () => {
      position_ref.value = studyAt('cover')
      makeWrapper({ real_transition: true })
      await moveTo(studyAt('hand'))
      mockSessionPaneEnter.mockClear()
      controllerMock.context.dispatch.mockClear()

      await moveTo(studyAt('studying'))

      await vi.waitFor(() => expect(dealtIn().length).toBeGreaterThan(0))
      expect(mockSessionPaneEnter).not.toHaveBeenCalled()
    })

    test('reports the deal-in done once a resumed session reaches studying', async () => {
      position_ref.value = studyAt('resuming')
      makeWrapper({ real_transition: true })

      await moveTo(studyAt('studying'))

      await vi.waitFor(() => expect(dealtIn().length).toBeGreaterThan(0))
    })

    test('reports no deal-in when the round pane enters', async () => {
      makeWrapper({ real_transition: true })

      await moveTo(studyAt('cover'))
      await nextFrames()

      expect(dealtIn()).toEqual([])
    })
  })

  // ── regression: outlet must not clip the swipe/drag animation ──────────────

  test('study-session__outlet does not carry overflow-hidden', () => {
    const { wrapper } = makeWrapper()
    const classes = wrapper.outlet.classes()
    expect(classes).not.toContain('overflow-hidden')
  })
})
