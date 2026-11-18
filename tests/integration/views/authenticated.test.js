import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, reactive, ref, useTemplateRef } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada, useQueryCache } from '@pinia/colada'
import AuthenticatedView from '@/views/app-shell/authenticated.vue'
import { useOverlayStore } from '@/stores/overlay-stack'
import { usePageAnchorClaim } from '@/composables/page-anchor'

const FakeRouteComponent = defineComponent({
  name: 'FakeRouteComponent',
  setup: () => () => h('div', { 'data-testid': 'fake-route-component' })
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

vi.mock('@/views/study-session/composables/session-resume', () => ({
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
  setup: () => () => h('div', { 'data-testid': 'pending-deletion-notice-stub' })
})

// The reactive proxy itself, so tests mutate through it (writes to the raw
// target below would bypass Vue's reactivity trap and never trigger the watch).
const mockMemberStore = reactive(mockMemberStoreState)

// ── Mount helper ──────────────────────────────────────────────────────────────
//
// Every instance sets up its own watch() on the shared reactive member-store
// singleton above, so a wrapper left mounted from a previous test would react
// to the next test's mutation too. Track and unmount after each test.

let activeWrapper
let activePinia

function mountAuthenticated({
  renderRouteSlot = false,
  routerViewStub = RouterViewStub,
  extraStubs = {}
} = {}) {
  activePinia = createTestingPinia({
    createSpy: vi.fn,
    stubActions: (_name, store) => store.$id !== 'overlay'
  })
  activeWrapper = shallowMount(AuthenticatedView, {
    global: {
      plugins: [activePinia, PiniaColada],
      stubs: {
        NavBar: true,
        TaroPhone: true,
        MobileDockHost: true,
        PendingDeletionNotice: PendingDeletionNoticeStub,
        RouteSkeleton: true,
        RouterView: renderRouteSlot ? routerViewStub : true,
        // Real Suspense so the matched-component branch (not just the
        // fallback) actually renders — auto-stubbing it hides both.
        Suspense: !renderRouteSlot,
        ...extraStubs
      }
    }
  })
  return activeWrapper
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
    activeWrapper?.unmount()
    activeWrapper = undefined
  })

  test('calls useResumeStudySession on setup, so refresh mid-session reopens the study modal', () => {
    mountAuthenticated()

    expect(mockUseResumeStudySession).toHaveBeenCalledOnce()
  })

  test('renders the nav-bar, taro-phone, and mobile-dock-host chrome', () => {
    const wrapper = mountAuthenticated()

    expect(wrapper.findComponent({ name: 'NavBar' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'TaroPhone' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'MobileDockHost' }).exists()).toBe(true)
  })

  test('renders the router-view outlet', () => {
    const wrapper = mountAuthenticated()

    expect(wrapper.findComponent({ name: 'RouterView' }).exists()).toBe(true)
  })

  test('renders the matched route component inside the transition/suspense wrapper', async () => {
    const wrapper = mountAuthenticated({ renderRouteSlot: true })
    await flushPromises()

    expect(wrapper.find('[data-testid="route-container"]').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'FakeRouteComponent' }).exists()).toBe(true)
  })

  // ── pending-deletion notice ────────────────────────────────────

  describe('pending-deletion notice', () => {
    test('renders the pending-deletion notice on a cold load of an already-suspended member', async () => {
      mockMemberStore.pending_deletion = true

      const wrapper = mountAuthenticated()
      await flushPromises()

      expect(wrapper.find('[data-testid="pending-deletion-notice-stub"]').exists()).toBe(true)
    })

    test('does not render the notice for a member in good standing', async () => {
      mockMemberStore.pending_deletion = false

      const wrapper = mountAuthenticated()
      await flushPromises()

      expect(wrapper.find('[data-testid="pending-deletion-notice-stub"]').exists()).toBe(false)
    })

    // the member row resolves after the shell has already mounted
    // (query lands async) — the watcher must react to that later flip, not
    // just the immediate value at mount time.
    test('renders the notice when pending_deletion flips true after mount', async () => {
      const wrapper = mountAuthenticated()
      await flushPromises()
      expect(wrapper.find('[data-testid="pending-deletion-notice-stub"]').exists()).toBe(false)

      mockMemberStore.pending_deletion = true
      await flushPromises()

      expect(wrapper.find('[data-testid="pending-deletion-notice-stub"]').exists()).toBe(true)
    })

    test('removes the notice when pending_deletion flips back to false', async () => {
      mockMemberStore.pending_deletion = true
      const wrapper = mountAuthenticated()
      await flushPromises()

      mockMemberStore.pending_deletion = false
      await flushPromises()

      expect(wrapper.find('[data-testid="pending-deletion-notice-stub"]').exists()).toBe(false)
    })

    // the checkpoint no longer diverts a pending-deletion member to
    // welcome — the shell renders the route skeleton underneath the panel
    // instead of redirecting away.
    test('the route-container still renders for a pending-deletion member — no redirect away from the shell', async () => {
      mockMemberStore.pending_deletion = true

      const wrapper = mountAuthenticated()
      await flushPromises()

      expect(wrapper.findComponent({ name: 'RouterView' }).exists()).toBe(true)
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

      const wrapper = mountAuthenticated({ renderRouteSlot: true })
      await flushPromises()

      expect(wrapper.find('[data-testid="route-skeleton-overlay"]').exists()).toBe(true)
    })

    test('a resolved member in good standing does not see the overlay, and the real route component renders', async () => {
      mockMemberStore.pending_deletion = false

      const wrapper = mountAuthenticated({ renderRouteSlot: true })
      await flushPromises()

      expect(wrapper.find('[data-testid="route-skeleton-overlay"]').exists()).toBe(false)
      expect(wrapper.findComponent({ name: 'FakeRouteComponent' }).exists()).toBe(true)
    })
  })

  // ── page scroll region ─────────────────────────────────────────
  //
  // The shell mounts the only page-level scroll region; a pane elsewhere in
  // the tree can claim its right edge, but nothing does by default.

  describe('page scroll region', () => {
    test('renders exactly one page-scroll-region', () => {
      const wrapper = mountAuthenticated()

      expect(wrapper.findAll('[data-testid="page-scroll-region"]')).toHaveLength(1)
    })

    test('carries no inline right style while nothing claims the anchor', () => {
      const wrapper = mountAuthenticated()

      const style = wrapper.find('[data-testid="page-scroll-region"]').attributes('style') ?? ''
      expect(style).not.toContain('right')
    })

    test('sets an inline right style once a pane claims the anchor', async () => {
      const ClaimingPane = defineComponent({
        name: 'ClaimingPane',
        setup() {
          const pane_ref = useTemplateRef('pane')
          usePageAnchorClaim(pane_ref)
          return () => h('div', { ref: 'pane', 'data-testid': 'claiming-pane' })
        }
      })

      const wrapper = mountAuthenticated({
        renderRouteSlot: true,
        routerViewStub: createRouterViewStub(ClaimingPane),
        extraStubs: { ClaimingPane: false }
      })
      await flushPromises()
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))

      const style = wrapper.find('[data-testid="page-scroll-region"]').attributes('style') ?? ''
      expect(style).toContain('right')
    })
  })

  // ── main bottom clearance ──────────────────────────────────────
  //
  // The dashboard's last row used to sit under the mobile footer — clearance
  // now comes from the shared <main>, not from any one view, so it must reserve
  // room for a real dock height and collapse to zero once the dock is gone.

  describe('main bottom clearance', () => {
    test('carries the mobile-dock-height padding term, falling back to 0px when the dock is absent', () => {
      const wrapper = mountAuthenticated()

      expect(wrapper.find('[data-testid="authenticated__main"]').classes()).toContain(
        'pb-[var(--mobile-dock-height,0px)]'
      )
    })
  })

  describe('pull-to-refresh', () => {
    test('is off on a route without meta.refreshable', async () => {
      mountAuthenticated()
      await flushPromises()

      expect(mockSetRefreshable).toHaveBeenCalledExactlyOnceWith(false)
    })

    test('is on for a refreshable route with no overlay open', async () => {
      reactive(mockRoute).meta = { refreshable: true }

      mountAuthenticated()
      await flushPromises()

      expect(mockSetRefreshable).toHaveBeenCalledExactlyOnceWith(true)
    })

    test('turns off when an overlay opens over a refreshable route, and back on when it closes', async () => {
      reactive(mockRoute).meta = { refreshable: true }
      mountAuthenticated()
      await flushPromises()
      const overlays = useOverlayStore(activePinia)

      overlays.push({ id: 'overlay-1', props: {}, settle: vi.fn() })
      await flushPromises()
      expect(mockSetRefreshable).toHaveBeenLastCalledWith(false)

      overlays.remove('overlay-1')
      await flushPromises()
      expect(mockSetRefreshable).toHaveBeenLastCalledWith(true)
      expect(mockSetRefreshable.mock.calls).toEqual([[true], [false], [true]])
    })

    test('stays off on a refreshable route mounted with an overlay already open', async () => {
      reactive(mockRoute).meta = { refreshable: true }
      const pinia = createTestingPinia({ createSpy: vi.fn })
      useOverlayStore(pinia).entries.push({ id: 'overlay-1' })
      activeWrapper = shallowMount(AuthenticatedView, {
        global: { plugins: [pinia, PiniaColada], stubs: { RouterView: true, Suspense: true } }
      })
      await flushPromises()

      expect(mockSetRefreshable).toHaveBeenCalledExactlyOnceWith(false)
    })

    test('turns on when navigating to a refreshable route', async () => {
      mountAuthenticated()
      await flushPromises()

      reactive(mockRoute).meta = { refreshable: true }
      await flushPromises()

      expect(mockSetRefreshable.mock.calls).toEqual([[false], [true]])
    })

    test('turns off when the shell unmounts, so a pull on the welcome page after sign-out does nothing', async () => {
      reactive(mockRoute).meta = { refreshable: true }
      mountAuthenticated()
      await flushPromises()

      activeWrapper.unmount()
      activeWrapper = undefined

      expect(mockSetRefreshable.mock.calls).toEqual([[true], [false]])
    })

    test('clears the refresh handler when the shell unmounts', async () => {
      const stopRefresh = vi.fn()
      mockOnRefresh.mockReturnValueOnce(stopRefresh)
      mountAuthenticated()
      await flushPromises()
      expect(stopRefresh).not.toHaveBeenCalled()

      activeWrapper.unmount()
      activeWrapper = undefined

      expect(stopRefresh).toHaveBeenCalledOnce()
    })

    test('a refresh invalidates every cached query', async () => {
      mountAuthenticated()
      await flushPromises()
      const query_cache = useQueryCache(activePinia)

      expect(mockOnRefresh).toHaveBeenCalledOnce()
      await mockOnRefresh.mock.calls[0][0]()

      expect(query_cache.invalidateQueries).toHaveBeenCalledExactlyOnceWith()
    })

    test('a refresh resolves once the queries are invalidated', async () => {
      mountAuthenticated()
      await flushPromises()
      useQueryCache(activePinia).invalidateQueries.mockResolvedValue(undefined)

      await expect(mockOnRefresh.mock.calls[0][0]()).resolves.toBeUndefined()
    })

    test('a refresh rejects when invalidating the queries fails', async () => {
      mountAuthenticated()
      await flushPromises()
      const failure = new Error('invalidate failed')
      useQueryCache(activePinia).invalidateQueries.mockRejectedValue(failure)

      await expect(mockOnRefresh.mock.calls[0][0]()).rejects.toBe(failure)
    })
  })
})
