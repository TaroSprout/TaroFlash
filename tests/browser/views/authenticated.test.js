import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada, useQueryCache } from '@pinia/colada'
import { useOverlayStore } from '@/overlay/stack'
import { makeModalInit } from '@tests/fixtures/overlay'
import { AuthenticatedView } from '@tests/support/views/app-shell/authenticated-view'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'
import { slotStub } from '@tests/helpers/slot-stub'

const FakeRouteComponent = defineComponent({
  name: 'FakeRouteComponent',
  setup: () => slotStub('fake-route-component')
})

// Renders the `v-slot="{ Component, route }"` content for real, so the
// transition/suspense/route-skeleton wiring around it gets exercised — the
// default auto-stub hides slot content entirely.
function createRouterViewStub(component) {
  return defineComponent({
    name: 'RouterView',
    setup(_props, { slots }) {
      const fakeRoute = { name: 'fake-route' }
      return () => slots.default?.({ Component: component, route: fakeRoute })
    }
  })
}

const RouterViewStub = createRouterViewStub(FakeRouteComponent)

const AppFrameStub = defineComponent({
  name: 'AppFrame',
  setup(_props, { slots }) {
    return () =>
      h('div', { 'data-testid': 'app-frame' }, [
        h('div', { 'data-testid': 'app-frame__header' }, slots.header?.()),
        h('div', { 'data-testid': 'app-frame__page-scroll' }, slots['page-scroll']?.()),
        h('div', { 'data-testid': 'app-frame__content' }, slots.default?.()),
        h('div', { 'data-testid': 'app-frame__dock' }, slots.dock?.())
      ])
  }
})

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockUseResumeStudySession, mockUseRouteTransition, mockMemberStoreState } = vi.hoisted(
  () => ({
    mockUseResumeStudySession: vi.fn(),
    // A real ref, not a plain `{ value: false }` object — the component reads
    // `show_skeleton_overlay.value` through the `show_skeleton` computed, so
    // the mock must carry real ref semantics for that read to mean anything.
    mockUseRouteTransition: vi.fn(() => ({
      show_skeleton_overlay: ref(false),
      onSuspensePending: vi.fn(),
      onSuspenseResolve: vi.fn(),
      onLeave: vi.fn(),
      onEnter: vi.fn()
    })),
    mockMemberStoreState: { pending_deletion: false }
  })
)

const { mockMarkScreenLoading, mockMarkScreenReady } = vi.hoisted(() => ({
  mockMarkScreenLoading: vi.fn(),
  mockMarkScreenReady: vi.fn()
}))

vi.mock('@/composables/dock/declarations', async (importOriginal) => ({
  ...(await importOriginal()),
  markScreenLoading: mockMarkScreenLoading,
  markScreenReady: mockMarkScreenReady,
  useResolvedDock: vi.fn(),
  useDockDeclaration: vi.fn()
}))

const SuspenseProbe = defineComponent({
  name: 'SuspenseProbe',
  emits: ['pending', 'resolve'],
  setup(_props, { emit, slots }) {
    return () =>
      h('div', [
        h('button', { 'data-testid': 'suspense-probe__pending', onClick: () => emit('pending') }),
        h('button', { 'data-testid': 'suspense-probe__resolve', onClick: () => emit('resolve') }),
        slots.default?.()
      ])
  }
})

const { mockRoute, mockSetRefreshable, mockOnRefresh } = vi.hoisted(() => ({
  mockRoute: { meta: {} },
  mockSetRefreshable: vi.fn(),
  mockOnRefresh: vi.fn(() => () => {})
}))

vi.mock('@/platform/refresh', () => ({
  setRefreshable: mockSetRefreshable,
  onRefresh: mockOnRefresh
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal()),
  useRoute: () => reactive(mockRoute)
}))

vi.mock('@/composables/resume-study-session', () => ({
  useResumeStudySession: mockUseResumeStudySession
}))

vi.mock('@/composables/ui/route-transition', () => ({
  useRouteTransition: mockUseRouteTransition
}))

// `reactive()` wraps the same hoisted target every call — Vue caches the proxy
// per target, so the component's useMemberStore() and this test file's mutate
// the same live object and the watch under test actually reacts.
vi.mock('@/stores/member', () => ({
  useMemberStore: () => reactive(mockMemberStoreState)
}))

const PendingDeletionNoticeStub = defineComponent({
  name: 'PendingDeletionNotice',
  setup: () => slotStub('pending-deletion-notice-stub')
})

// The reactive proxy itself, so tests mutate through it (writes to the raw
// target below would bypass Vue's reactivity trap and never trigger the watch).
const mockMemberStore = reactive(mockMemberStoreState)

// ── Mount helper ──────────────────────────────────────────────────────────────
//
// Every instance sets up its own watch() on the shared reactive member-store
// singleton above, so a wrapper left mounted from a previous test would react
// to the next test's mutation too. Track and unmount after each test.

let view
let activePinia

function options({
  renderRouteSlot = false,
  routerViewStub = RouterViewStub,
  extraStubs = {}
} = {}) {
  activePinia = createTestingPinia({
    createSpy: vi.fn,
    stubActions: (_name, store) => store.$id !== 'overlay'
  })
  return {
    shallow: true,
    global: {
      plugins: [activePinia, PiniaColada],
      stubs: {
        AppFrame: AppFrameStub,
        NavBar: true,
        TaroPhone: true,
        PendingDeletionNotice: PendingDeletionNoticeStub,
        RouteSkeleton: true,
        RouterView: renderRouteSlot ? routerViewStub : true,
        // Real Suspense so the matched-component branch (not just the
        // fallback) actually renders — auto-stubbing it hides both.
        Suspense: !renderRouteSlot,
        ...extraStubs
      }
    }
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('AuthenticatedView', () => {
  beforeEach(() => {
    mockUseResumeStudySession.mockClear()
    mockUseRouteTransition.mockClear()
    mockMemberStore.pending_deletion = false
    mockSetRefreshable.mockClear()
    mockOnRefresh.mockClear()
    reactive(mockRoute).meta = {}
  })

  afterEach(() => {
    view?.unmount()
    view = undefined
  })

  test('calls useResumeStudySession on setup, so refresh mid-session reopens the study modal', () => {
    view = AuthenticatedView.mount(options())

    expect(mockUseResumeStudySession).toHaveBeenCalledOnce()
  })

  test('renders the nav-bar, taro-phone, and dock chrome', () => {
    view = AuthenticatedView.mount(options())

    expect(view.nav_bar.exists()).toBe(true)
    expect(view.taro_phone.exists()).toBe(true)
    expect(view.dock.exists()).toBe(true)
  })

  test('supplies the page scroll region to the frame, targeting the page and revealing on scroll', () => {
    view = AuthenticatedView.mount(options())
    const slot = SlotProbe.in(view, 'app-frame__page-scroll')
    const region = view.scoped_to(slot).page_scroll_region

    expect(region.exists()).toBe(true)
    expect(region.attributes('target')).toBe('html')
    expect(region.attributes('reveal')).toBe('scroll')
    expect(region.attributes('gutter')).toBe('none')
  })

  test('renders the router-view outlet', () => {
    view = AuthenticatedView.mount(options())

    expect(view.router_view.exists()).toBe(true)
  })

  test('renders the matched route component inside the transition/suspense wrapper', async () => {
    view = AuthenticatedView.mount(options({ renderRouteSlot: true }))
    await flushPromises()

    expect(view.route_container.exists()).toBe(true)
    expect(view.route_component(FakeRouteComponent).exists()).toBe(true)
  })

  describe('route remounts', () => {
    const setups = vi.fn()
    const CountingScreen = defineComponent({
      name: 'CountingScreen',
      setup() {
        setups()
        return () => h('div')
      }
    })
    const keyed_route = reactive({ name: 'deck', path: '/deck/1', fullPath: '/deck/1' })
    const KeyedRouterView = defineComponent({
      name: 'RouterView',
      setup(_props, { slots }) {
        return () => slots.default?.({ Component: CountingScreen, route: keyed_route })
      }
    })

    beforeEach(() => {
      setups.mockClear()
      Object.assign(keyed_route, { name: 'deck', path: '/deck/1', fullPath: '/deck/1' })
    })

    test('a new path under the same route remounts the screen', async () => {
      view = AuthenticatedView.mount(
        options({
          renderRouteSlot: true,
          routerViewStub: KeyedRouterView,
          extraStubs: { CountingScreen: false }
        })
      )
      await flushPromises()

      Object.assign(keyed_route, { path: '/deck/2', fullPath: '/deck/2' })
      await flushPromises()

      expect(setups).toHaveBeenCalledTimes(2)
    })

    test('a query-only change keeps the screen mounted', async () => {
      view = AuthenticatedView.mount(
        options({
          renderRouteSlot: true,
          routerViewStub: KeyedRouterView,
          extraStubs: { CountingScreen: false }
        })
      )
      await flushPromises()

      keyed_route.fullPath = '/deck/1?tab=cards'
      await flushPromises()

      expect(setups).toHaveBeenCalledOnce()
    })
  })

  describe('route loading', () => {
    function probedOptions() {
      return options({
        renderRouteSlot: true,
        extraStubs: { Suspense: SuspenseProbe }
      })
    }

    beforeEach(() => {
      mockMarkScreenLoading.mockClear()
      mockMarkScreenReady.mockClear()
    })

    test('marks the route loading and runs the transition hook when its suspense goes pending', async () => {
      view = AuthenticatedView.mount(probedOptions())
      await flushPromises()
      const { onSuspensePending } = mockUseRouteTransition.mock.results.at(-1).value

      await SlotProbe.in(view, 'suspense-probe__pending').root.trigger('click')

      expect(mockMarkScreenLoading).toHaveBeenCalledExactlyOnceWith('fake-route')
      expect(onSuspensePending).toHaveBeenCalledOnce()
    })

    test('marks the route ready and runs the transition hook when its suspense resolves', async () => {
      view = AuthenticatedView.mount(probedOptions())
      await flushPromises()
      const { onSuspenseResolve } = mockUseRouteTransition.mock.results.at(-1).value

      await SlotProbe.in(view, 'suspense-probe__resolve').root.trigger('click')

      expect(mockMarkScreenReady).toHaveBeenCalledExactlyOnceWith('fake-route')
      expect(onSuspenseResolve).toHaveBeenCalledOnce()
    })
  })

  // ── pending-deletion notice ────────────────────────────────────

  describe('pending-deletion notice', () => {
    test('renders the pending-deletion notice on a cold load of an already-suspended member', async () => {
      mockMemberStore.pending_deletion = true

      view = AuthenticatedView.mount(options())
      await flushPromises()

      expect(SlotProbe.in(view, 'pending-deletion-notice-stub').exists).toBe(true)
    })

    test('does not render the notice for a member in good standing', async () => {
      mockMemberStore.pending_deletion = false

      view = AuthenticatedView.mount(options())
      await flushPromises()

      expect(SlotProbe.in(view, 'pending-deletion-notice-stub').exists).toBe(false)
    })

    // the member row resolves after the shell has already mounted
    // (query lands async) — the watcher must react to that later flip, not
    // just the immediate value at mount time.
    test('renders the notice when pending_deletion flips true after mount', async () => {
      view = AuthenticatedView.mount(options())
      await flushPromises()
      expect(SlotProbe.in(view, 'pending-deletion-notice-stub').exists).toBe(false)

      mockMemberStore.pending_deletion = true
      await flushPromises()

      expect(SlotProbe.in(view, 'pending-deletion-notice-stub').exists).toBe(true)
    })

    test('removes the notice when pending_deletion flips back to false', async () => {
      mockMemberStore.pending_deletion = true
      view = AuthenticatedView.mount(options())
      await flushPromises()

      mockMemberStore.pending_deletion = false
      await flushPromises()

      expect(SlotProbe.in(view, 'pending-deletion-notice-stub').exists).toBe(false)
    })

    // the checkpoint no longer diverts a pending-deletion member to
    // welcome — the shell renders the route skeleton underneath the panel
    // instead of redirecting away.
    test('the route-container still renders for a pending-deletion member — no redirect away from the shell', async () => {
      mockMemberStore.pending_deletion = true

      view = AuthenticatedView.mount(options())
      await flushPromises()

      expect(view.router_view.exists()).toBe(true)
    })
  })

  // ── route-skeleton overlay ─────────────────────────────────────
  //
  // The overlay must mask a pending-deletion member's real route content —
  // decks are RLS-zeroed, but the dashboard/account section itself still
  // painted behind the restore dialog before the fix.

  describe('route-skeleton overlay', () => {
    test('a pending-deletion member sees the route-skeleton overlay over their real route content', async () => {
      mockMemberStore.pending_deletion = true

      view = AuthenticatedView.mount(options({ renderRouteSlot: true }))
      await flushPromises()

      expect(view.route_skeleton_overlay.exists()).toBe(true)
    })

    test('a resolved member in good standing does not see the overlay, and the real route component renders', async () => {
      mockMemberStore.pending_deletion = false

      view = AuthenticatedView.mount(options({ renderRouteSlot: true }))
      await flushPromises()

      expect(view.route_skeleton_overlay.exists()).toBe(false)
      expect(view.route_component(FakeRouteComponent).exists()).toBe(true)
    })
  })

  describe('app frame', () => {
    test('puts the nav-bar in the header slot', () => {
      view = AuthenticatedView.mount(options())

      const header = view.scoped_to(SlotProbe.in(view, 'app-frame__header'))

      expect(header.nav_bar.exists()).toBe(true)
    })

    test('puts the taro-phone in the dock slot', () => {
      view = AuthenticatedView.mount(options())

      const dock = view.scoped_to(SlotProbe.in(view, 'app-frame__dock'))

      expect(dock.taro_phone.exists()).toBe(true)
    })

    test('puts the dock in the dock slot', () => {
      view = AuthenticatedView.mount(options())

      const dock = view.scoped_to(SlotProbe.in(view, 'app-frame__dock'))

      expect(dock.dock.exists()).toBe(true)
    })

    test('fills the dock side-phone slot with the taro-phone dock chip', () => {
      const DockStub = defineComponent({
        name: 'Dock',
        setup(_props, { slots }) {
          return () => h('div', { 'data-testid': 'dock-stub' }, slots['side-phone']?.())
        }
      })
      view = AuthenticatedView.mount(options({ extraStubs: { Dock: DockStub } }))

      const dock = view.scoped_to(SlotProbe.in(view, 'dock-stub'))

      expect(dock.taro_phone_dock_chip.exists()).toBe(true)
    })

    test('puts the router-view outlet in the content slot', () => {
      view = AuthenticatedView.mount(options())

      const content = view.scoped_to(SlotProbe.in(view, 'app-frame__content'))

      expect(content.router_view.exists()).toBe(true)
    })

    test('renders no main of its own around the route container', async () => {
      view = AuthenticatedView.mount(options({ renderRouteSlot: true }))
      await flushPromises()

      expect(view.mains).toHaveLength(0)
      expect(view.route_container.exists()).toBe(true)
    })
  })

  describe('pull-to-refresh', () => {
    test('is off on a route without meta.refreshable', async () => {
      view = AuthenticatedView.mount(options())
      await flushPromises()

      expect(mockSetRefreshable).toHaveBeenCalledExactlyOnceWith(false)
    })

    test('is on for a refreshable route with no overlay open', async () => {
      reactive(mockRoute).meta = { refreshable: true }

      view = AuthenticatedView.mount(options())
      await flushPromises()

      expect(mockSetRefreshable).toHaveBeenCalledExactlyOnceWith(true)
    })

    test('turns off when an overlay opens over a refreshable route, and back on when it closes', async () => {
      reactive(mockRoute).meta = { refreshable: true }
      view = AuthenticatedView.mount(options())
      await flushPromises()
      const overlays = useOverlayStore(activePinia)

      overlays.add(makeModalInit('overlay-1'))
      await flushPromises()
      expect(mockSetRefreshable).toHaveBeenLastCalledWith(false)

      overlays.remove('overlay-1')
      await flushPromises()
      expect(mockSetRefreshable).toHaveBeenLastCalledWith(true)
      expect(mockSetRefreshable.mock.calls).toEqual([[true], [false], [true]])
    })

    test('stays off on a refreshable route mounted with an overlay already open', async () => {
      reactive(mockRoute).meta = { refreshable: true }
      const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
      useOverlayStore(pinia).add(makeModalInit('overlay-1'))
      view = AuthenticatedView.mount({
        shallow: true,
        global: { plugins: [pinia, PiniaColada], stubs: { RouterView: true, Suspense: true } }
      })
      await flushPromises()

      expect(mockSetRefreshable).toHaveBeenCalledExactlyOnceWith(false)
    })

    test('turns on when navigating to a refreshable route', async () => {
      view = AuthenticatedView.mount(options())
      await flushPromises()

      reactive(mockRoute).meta = { refreshable: true }
      await flushPromises()

      expect(mockSetRefreshable.mock.calls).toEqual([[false], [true]])
    })

    test('turns off when the shell unmounts, so a pull on the welcome page after sign-out does nothing', async () => {
      reactive(mockRoute).meta = { refreshable: true }
      view = AuthenticatedView.mount(options())
      await flushPromises()

      view.unmount()
      view = undefined

      expect(mockSetRefreshable.mock.calls).toEqual([[true], [false]])
    })

    test('clears the refresh handler when the shell unmounts', async () => {
      const stopRefresh = vi.fn()
      mockOnRefresh.mockReturnValueOnce(stopRefresh)
      view = AuthenticatedView.mount(options())
      await flushPromises()
      expect(stopRefresh).not.toHaveBeenCalled()

      view.unmount()
      view = undefined

      expect(stopRefresh).toHaveBeenCalledOnce()
    })

    test('a refresh invalidates every cached query', async () => {
      view = AuthenticatedView.mount(options())
      await flushPromises()
      const query_cache = useQueryCache(activePinia)

      expect(mockOnRefresh).toHaveBeenCalledOnce()
      await mockOnRefresh.mock.calls[0][0]()

      expect(query_cache.invalidateQueries).toHaveBeenCalledExactlyOnceWith()
    })

    test('a refresh resolves once the queries are invalidated', async () => {
      view = AuthenticatedView.mount(options())
      await flushPromises()
      useQueryCache(activePinia).invalidateQueries.mockResolvedValue(undefined)

      await expect(mockOnRefresh.mock.calls[0][0]()).resolves.toBeUndefined()
    })

    test('a refresh rejects when invalidating the queries fails', async () => {
      view = AuthenticatedView.mount(options())
      await flushPromises()
      const failure = new Error('invalidate failed')
      useQueryCache(activePinia).invalidateQueries.mockRejectedValue(failure)

      await expect(mockOnRefresh.mock.calls[0][0]()).rejects.toBe(failure)
    })
  })
})
