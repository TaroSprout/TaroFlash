import '@/styles/main.css'
import { COLUMN_TOKENS } from '@/utils/width-lines'
import { dialogCardPlacement } from '@/overlay/placement/dialog-card'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import AppWindow from '@/components/layout-kit/app-window/index.vue'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, ref, nextTick } from 'vue'
import FeedbackBoard from '@/components/feedback/feedback-board.vue'
import FeedbackSubmitDialog from '@/components/feedback/feedback-submit-dialog.vue'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { motionStoreStub } from '@tests/fixtures/motion'
import { slotStub } from '@tests/helpers/slot-stub'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockItems = ref([])
const mockStatus = ref('success')

const { modalOpenMock, mockEmitSfx, mockRefetch, mockShake } = vi.hoisted(() => ({
  modalOpenMock: vi.fn(),
  mockEmitSfx: vi.fn(),
  mockRefetch: vi.fn(),
  mockShake: vi.fn()
}))

vi.mock('@/api/feedback', () => ({
  useFeedbackItemsQuery: () => ({ data: mockItems, status: mockStatus, refetch: mockRefetch }),
  useToggleFeedbackVoteMutation: () => ({ mutateAsync: vi.fn(), isLoading: { value: false } }),
  useSubmitFeedbackMutation: () => ({ mutateAsync: vi.fn(), isLoading: { value: false } })
}))

vi.mock('@/overlay/open', () => ({
  useOverlay: () => ({ open: modalOpenMock })
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

vi.mock('@/utils/animations/shake', () => ({ shake: mockShake }))

// ── Stubs ─────────────────────────────────────────────────────────────────────

const FeedbackCardStub = defineComponent({
  name: 'FeedbackCard',
  props: ['item'],
  setup(props) {
    return () => h('div', { 'data-testid': 'feedback-card-stub', 'data-item-id': props.item.id })
  }
})

const FeedbackSkeletonStub = defineComponent({
  name: 'FeedbackSkeleton',
  setup: () => slotStub('feedback-skeleton-stub')
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function mountBoard(dismiss = vi.fn()) {
  return {
    dismiss,
    wrapper: shallowMount(FeedbackBoard, {
      global: {
        renderStubDefaultSlot: true,
        stubs: {
          AppWindow: false,
          UiButton: false,
          FeedbackCard: FeedbackCardStub,
          FeedbackSkeleton: FeedbackSkeletonStub
        },
        provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss }) }
      }
    })
  }
}

beforeEach(() => {
  mockItems.value = []
  mockStatus.value = 'success'
  mockRefetch.mockReset()
  mockShake.mockReset()
  mockEmitSfx.mockClear()
})

// ── Content ───────────────────────────────────────────────────────────────────

describe('FeedbackBoard — content', () => {
  test('renders the app-window with the feedback-board title', () => {
    const { wrapper } = mountBoard()
    expect(wrapper.findComponent(AppWindow).props('title')).toBe('Feedback')
  })

  test('renders one feedback-card per item from useFeedbackItemsQuery', () => {
    mockItems.value = [{ id: 1 }, { id: 2 }, { id: 3 }]
    const { wrapper } = mountBoard()
    expect(wrapper.findAllComponents(FeedbackCardStub)).toHaveLength(3)
  })

  test('renders no feedback-cards when the list is empty', () => {
    mockItems.value = []
    const { wrapper } = mountBoard()
    expect(wrapper.findAllComponents(FeedbackCardStub)).toHaveLength(0)
  })

  test('passes each item through to its feedback-card', () => {
    mockItems.value = [{ id: 7 }]
    const { wrapper } = mountBoard()
    expect(wrapper.findComponent(FeedbackCardStub).props('item')).toEqual({ id: 7 })
  })

  test('the submit button reads Leave Feedback', () => {
    const { wrapper } = mountBoard()
    expect(wrapper.find('[data-testid="feedback-board__submit-button"]').text()).toBe(
      'Leave Feedback'
    )
  })

  test('opts the window body into scroll_body', () => {
    const { wrapper } = mountBoard()
    expect(wrapper.findComponent(AppWindow).props('scroll_body')).toBe(true)
  })

  test('renders the submit button inside the app-window footer, not the scrolling body', () => {
    const { wrapper } = mountBoard()
    const footer = wrapper.find('[data-testid="app-window__footer"]')
    expect(footer.find('[data-testid="feedback-board__submit-button"]').exists()).toBe(true)
    expect(
      wrapper
        .find('[data-testid="app-window__body"]')
        .find('[data-testid="feedback-board__submit-button"]')
        .exists()
    ).toBe(false)
  })
})

// ── Loading state ───────────────────────────────────────────────

describe('FeedbackBoard — loading state', () => {
  test('renders feedback-skeleton while the query status is pending, not the card list', () => {
    mockStatus.value = 'pending'
    mockItems.value = [{ id: 1 }]
    const { wrapper } = mountBoard()

    expect(wrapper.findComponent(FeedbackSkeletonStub).exists()).toBe(true)
    expect(wrapper.findAllComponents(FeedbackCardStub)).toHaveLength(0)
  })

  test('swaps to the feedback-card list once the query resolves', () => {
    mockStatus.value = 'success'
    mockItems.value = [{ id: 1 }, { id: 2 }]
    const { wrapper } = mountBoard()

    expect(wrapper.findComponent(FeedbackSkeletonStub).exists()).toBe(false)
    expect(wrapper.findAllComponents(FeedbackCardStub)).toHaveLength(2)
  })

  test('keys the placeholder off query status, not off an empty item list', () => {
    mockStatus.value = 'success'
    mockItems.value = []
    const { wrapper } = mountBoard()

    expect(wrapper.findComponent(FeedbackSkeletonStub).exists()).toBe(false)
  })

  test('renders the title, intro text, and submit button while the query is pending', () => {
    mockStatus.value = 'pending'
    const { wrapper } = mountBoard()

    expect(wrapper.findComponent(AppWindow).props('title')).toBe('Feedback')
    expect(wrapper.find('[data-testid="feedback-board__intro"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="feedback-board__submit-button"]').exists()).toBe(true)
  })

  test('the submit button stays pressable while the query is pending', async () => {
    mockStatus.value = 'pending'
    modalOpenMock.mockReset()
    const { wrapper } = mountBoard()

    await wrapper.find('[data-testid="feedback-board__submit-button"]').trigger('click')

    expect(modalOpenMock).toHaveBeenCalledWith(FeedbackSubmitDialog, {
      placement: dialogCardPlacement('lg')
    })
  })
})

// ── Fixed geometry ───────────────────────────────────────────────
// The board is the one window that pins its own width and height, so the
// breakpoint that switches those on has to be wider than the width itself —
// gate them any earlier and the window is wider than the screen showing it.
// The utility names are the only signal for this: the sizes never render in
// this environment, and nothing else records which breakpoint owns them.

const WINDOW_COLUMN = '[data-testid="feedback-board"] [data-testid="app-window__body"]'

const WINDOW_FOOTER_COLUMN = '[data-testid="feedback-board"] [data-testid="app-window__footer"]'

describe('FeedbackBoard — fixed size', () => {
  let host

  afterEach(() => host?.remove())

  function mountAttached() {
    host = document.createElement('div')
    document.body.appendChild(host)

    return shallowMount(FeedbackBoard, {
      attachTo: host,
      global: {
        renderStubDefaultSlot: true,
        stubs: {
          AppWindow: false,
          UiButton: false,
          FeedbackCard: FeedbackCardStub,
          FeedbackSkeleton: FeedbackSkeletonStub
        },
        provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss: vi.fn() }) }
      }
    })
  }

  function bodyInsetAt(wrapper, column_width) {
    const column = wrapper.find(WINDOW_COLUMN).element
    column.style.width = `${column_width}px`

    const body = wrapper.find('[data-testid="feedback-board__body"]').element
    return parseFloat(getComputedStyle(body).paddingLeft)
  }

  test('keeps a fixed size whatever the window column measures', () => {
    const wrapper = mountAttached()
    const root = wrapper.find('[data-testid="feedback-board"]').element
    const before = root.getBoundingClientRect()
    bodyInsetAt(wrapper, 300)

    const after = root.getBoundingClientRect()
    expect(after.width).toBe(before.width)
    expect(after.height).toBe(before.height)
  })

  test('the body gets its wide inset exactly at the window-msm token', () => {
    const wrapper = mountAttached()
    const token = COLUMN_TOKENS['--column-window-msm']

    expect(bodyInsetAt(wrapper, token - 1)).toBeLessThan(bodyInsetAt(wrapper, token))
  })

  test('the body keeps one inset at every column width below the token', () => {
    const wrapper = mountAttached()

    expect(bodyInsetAt(wrapper, 300)).toBe(
      bodyInsetAt(wrapper, COLUMN_TOKENS['--column-window-msm'] - 1)
    )
  })

  test('the footer actions follow the same token', () => {
    const wrapper = mountAttached()
    const token = COLUMN_TOKENS['--column-window-msm']
    const actions = wrapper.find('[data-testid="feedback-board__actions"]').element
    const inset = (px) => {
      wrapper.find(WINDOW_FOOTER_COLUMN).element.style.width = `${px}px`
      return parseFloat(getComputedStyle(actions).paddingLeft)
    }

    expect(inset(token - 1)).toBeLessThan(inset(token))
  })

  test('leaves the gap below the wall to the footer, not the body', () => {
    const { wrapper } = mountBoard()
    const body = wrapper.find('[data-testid="feedback-board__body"]').classes()

    expect(body.some((c) => /(^|:)pb-/.test(c))).toBe(false)
    expect(wrapper.find('[data-testid="feedback-board__actions"]').classes()).toContain('pb-6')
  })
})

// ── Close wiring ──────────────────────────────────────────────────────────────

describe('FeedbackBoard — close wiring', () => {
  test('app-window close event routes through the overlay context dismiss', async () => {
    const { wrapper, dismiss } = mountBoard()
    await wrapper.findComponent(AppWindow).vm.$emit('close')
    expect(dismiss).toHaveBeenCalledOnce()
    expect(dismiss.mock.calls[0]).toEqual([])
  })
})

// ── Submit dialog wiring ─────────────────────────────────────────────────────

describe('FeedbackBoard — submit dialog wiring', () => {
  beforeEach(() => {
    modalOpenMock.mockReset()
    mockEmitSfx.mockClear()
  })

  test('pressing the submit button opens FeedbackSubmitDialog as a stacked overlay via useOverlay().open', async () => {
    const { wrapper } = mountBoard()
    await wrapper.find('[data-testid="feedback-board__submit-button"]').trigger('click')
    expect(modalOpenMock).toHaveBeenCalledWith(FeedbackSubmitDialog, {
      placement: dialogCardPlacement('lg')
    })
  })

  test('pressing the submit button plays dialog.open-chime', async () => {
    const { wrapper } = mountBoard()
    await wrapper.find('[data-testid="feedback-board__submit-button"]').trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.open-chime')
  })
})

// ── Error state ─────────────────────────────────────────────────
// The query is mocked wholesale, so the initial pending→error transition is
// driven the same way the pending→success one already is above: by mutating
// the mocked status ref and letting the component's own watcher react to it.

describe('FeedbackBoard — error state', () => {
  test('renders the error node and plays notice.error on the initial fetch failure', async () => {
    mockStatus.value = 'pending'
    const { wrapper } = mountBoard()

    mockStatus.value = 'error'
    await nextTick()

    expect(wrapper.find('[data-testid="feedback-board__error"]').exists()).toBe(true)
    expect(mockEmitSfx).toHaveBeenCalledWith('notice.error')
  })

  test('retry wires to refetch and swaps the error node for the card list on success', async () => {
    mockStatus.value = 'pending'
    const { wrapper } = mountBoard()
    mockStatus.value = 'error'
    await nextTick()

    mockRefetch.mockImplementation(() => {
      mockItems.value = [{ id: 1 }]
      mockStatus.value = 'success'
    })

    await wrapper.find('[data-testid="feedback-board__retry-button"]').trigger('click')
    await flushPromises()

    expect(mockRefetch).toHaveBeenCalledOnce()
    expect(wrapper.find('[data-testid="feedback-board__error"]').exists()).toBe(false)
    expect(wrapper.findAllComponents(FeedbackCardStub)).toHaveLength(1)
  })

  // The query layer holds `status` at 'error' across a repeat failure, so the
  // component's `watch(status, ...)` never re-fires for this case — `onRetry`
  // checks `was_already_error` directly against the pre-refetch value instead
  // of relying on the watcher.
  test('retry that fails again shakes the error message and plays ui.rejected, without changing the message text', async () => {
    mockStatus.value = 'pending'
    const { wrapper } = mountBoard()
    mockStatus.value = 'error'
    await nextTick()

    const messageBefore = wrapper.find('[data-testid="feedback-board__error-message"]').text()
    mockEmitSfx.mockClear()

    mockRefetch.mockImplementation(() => {
      mockStatus.value = 'error'
    })

    await wrapper.find('[data-testid="feedback-board__retry-button"]').trigger('click')
    await flushPromises()

    // The tap press cue and the repeat-failure rejection are two distinct
    // events at two distinct phases — both are expected on this one press.
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.rejected')
    expect(mockShake).toHaveBeenCalledOnce()
    expect(wrapper.find('[data-testid="feedback-board__error-message"]').text()).toBe(messageBefore)
  })

  test('pressing the retry button plays the default press cue', async () => {
    mockStatus.value = 'pending'
    const { wrapper } = mountBoard()
    mockStatus.value = 'error'
    await nextTick()

    mockRefetch.mockImplementation(() => {
      mockStatus.value = 'success'
      mockItems.value = [{ id: 1 }]
    })

    await wrapper.find('[data-testid="feedback-board__retry-button"]').trigger('click')
    await flushPromises()

    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })

  // `was_already_error` is read once, before the refetch, so a failure that
  // follows an intervening success is a genuine 'success' -> 'error'
  // transition — the watcher fires and plays the first-failure cue, not the
  // repeat one.
  test('a failure -> success -> failure sequence replays the first-failure cue, not the repeat one', async () => {
    mockStatus.value = 'pending'
    const { wrapper } = mountBoard()
    mockStatus.value = 'error'
    await nextTick()
    expect(mockEmitSfx).toHaveBeenCalledWith('notice.error')

    mockRefetch.mockImplementation(() => {
      mockStatus.value = 'success'
    })
    await wrapper.find('[data-testid="feedback-board__retry-button"]').trigger('click')
    await flushPromises()

    mockEmitSfx.mockClear()
    mockRefetch.mockImplementation(() => {
      mockStatus.value = 'error'
    })
    // Second failure comes from 'success', a genuine value change, so the
    // watcher does fire here — unlike the same-value 'error' -> 'error' case above.
    mockStatus.value = 'error'
    await nextTick()

    expect(mockEmitSfx).toHaveBeenCalledWith('notice.error')
    expect(mockEmitSfx).not.toHaveBeenCalledWith('ui.rejected')
  })

  test('title, intro, and submit button stay available while the board is in the error state', async () => {
    mockStatus.value = 'pending'
    const { wrapper } = mountBoard()
    mockStatus.value = 'error'
    await nextTick()

    expect(wrapper.findComponent(AppWindow).props('title')).toBe('Feedback')
    expect(wrapper.find('[data-testid="feedback-board__intro"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="feedback-board__submit-button"]').exists()).toBe(true)
  })
})

// ── Empty state ─────────────────────────────────────────────────

describe('FeedbackBoard — empty state', () => {
  test('renders the empty state when the query resolves to an empty list, distinct from the error state', () => {
    mockStatus.value = 'success'
    mockItems.value = []
    const { wrapper } = mountBoard()

    expect(wrapper.find('[data-testid="feedback-board__empty"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="feedback-board__error"]').exists()).toBe(false)
  })

  test('renders the empty state when items is undefined rather than an empty array', () => {
    mockStatus.value = 'success'
    mockItems.value = undefined
    const { wrapper } = mountBoard()

    expect(wrapper.find('[data-testid="feedback-board__empty"]').exists()).toBe(true)
    expect(wrapper.findAllComponents(FeedbackCardStub)).toHaveLength(0)
  })

  test('title, intro, and submit button stay available while the board is empty', () => {
    mockStatus.value = 'success'
    mockItems.value = []
    const { wrapper } = mountBoard()

    expect(wrapper.findComponent(AppWindow).props('title')).toBe('Feedback')
    expect(wrapper.find('[data-testid="feedback-board__intro"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="feedback-board__submit-button"]').exists()).toBe(true)
  })
})

// ── Populated state ─────────────────────────────────────────────

describe('FeedbackBoard — populated state', () => {
  test('title, intro, and submit button stay available while the board shows cards', () => {
    mockStatus.value = 'success'
    mockItems.value = [{ id: 1 }]
    const { wrapper } = mountBoard()

    expect(wrapper.findComponent(AppWindow).props('title')).toBe('Feedback')
    expect(wrapper.find('[data-testid="feedback-board__intro"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="feedback-board__submit-button"]').exists()).toBe(true)
  })
})
