import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────
//
// The single checkpoint is registered via `router.beforeEach(async (to) => {...})`
// at module scope in src/router/index.ts — there's no per-route `beforeEnter` to
// grab anymore. We spy on `createRouter` (keeping the real implementation) so we
// can capture the exact guard function the module registers, then invoke it
// directly with `to` objects built from the real router's own `resolve()` — this
// exercises the real route table's meta (including parent→child meta merge)
// without triggering navigation, dynamic chunk loads, or component mounting.

const {
  mockSessionStore,
  mockMemberStore,
  mockUseCan,
  mockPrefetchMemberById,
  mockPrefetchResolvedCapabilities,
  mockIsPasswordRecoveryUrl,
  mockTrackPageview,
  mockPreloadModals
} = vi.hoisted(() => ({
  mockPreloadModals: vi.fn(),
  mockPrefetchResolvedCapabilities: vi.fn(),
  mockSessionStore: { ensureResolved: vi.fn() },
  mockMemberStore: {},
  mockUseCan: vi.fn(),
  mockPrefetchMemberById: vi.fn(),
  mockIsPasswordRecoveryUrl: vi.fn(),
  mockTrackPageview: vi.fn()
}))

vi.mock('@/stores/session', () => ({
  useSessionStore: () => mockSessionStore
}))

vi.mock('@/stores/member', () => ({
  useMemberStore: () => mockMemberStore
}))

vi.mock('@/composables/can', () => ({
  useCan: mockUseCan
}))

vi.mock('@/api/session', () => ({
  isPasswordRecoveryUrl: mockIsPasswordRecoveryUrl
}))

vi.mock('@/api/members', () => ({
  prefetchMemberById: mockPrefetchMemberById
}))

vi.mock('@/api/capabilities', () => ({
  prefetchResolvedCapabilities: mockPrefetchResolvedCapabilities
}))

vi.mock('@/overlay', async (importOriginal) => ({
  ...(await importOriginal()),
  preloadModals: mockPreloadModals
}))

vi.mock('@/utils/analytics/plausible', () => ({
  trackPageview: mockTrackPageview
}))

// Not under test here; avoids pulling in the real view (and its own composable
// tree) just to resolve the route table.
vi.mock('@/views/app-shell/authenticated.vue', () => ({ default: {} }))

const guardHolder = vi.hoisted(() => ({ before_each: [], before_resolve: undefined }))
const afterEachHolder = vi.hoisted(() => ({ current: undefined }))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    createRouter: (options) => {
      const instance = actual.createRouter(options)
      const originalBeforeEach = instance.beforeEach.bind(instance)
      instance.beforeEach = (guard) => {
        guardHolder.before_each.push(guard)
        return originalBeforeEach(guard)
      }
      const originalBeforeResolve = instance.beforeResolve.bind(instance)
      instance.beforeResolve = (guard) => {
        guardHolder.before_resolve = guard
        return originalBeforeResolve(guard)
      }
      const originalAfterEach = instance.afterEach.bind(instance)
      instance.afterEach = (hook) => {
        afterEachHolder.current = hook
        return originalAfterEach(hook)
      }
      return instance
    }
  }
})

import router from '@/router/index'

// ── Helpers ───────────────────────────────────────────────────────────────────

function resolveTo(path) {
  return router.resolve(path)
}

function capturedGuard(to) {
  return guardHolder.before_each[0](to)
}

function preloadGuard(to) {
  return guardHolder.before_each[1](to)
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  mockSessionStore.ensureResolved.mockReset().mockResolvedValue(true)
  mockMemberStore.pending_deletion = false
  mockUseCan.mockReset().mockReturnValue({ useAudioReader: { value: true } })
  mockPrefetchMemberById.mockReset().mockResolvedValue(undefined)
  mockPrefetchResolvedCapabilities.mockReset().mockResolvedValue(undefined)
  mockIsPasswordRecoveryUrl.mockReset().mockReturnValue(false)
  mockTrackPageview.mockReset()
  mockPreloadModals.mockReset().mockResolvedValue([])
})

describe('router — the single auth checkpoint', () => {
  test('registers the auth checkpoint and the modal preload as its only beforeEach guards', () => {
    expect(guardHolder.before_each).toHaveLength(2)
  })

  // ── requiresAuth ────────────────────────────────────────────────────────────

  describe('requiresAuth', () => {
    test('a signed-out visitor hitting a shell URL is redirected to welcome carrying the original path as next', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(false)
      const to = resolveTo('/deck/123')

      const result = await capturedGuard(to)

      expect(result).toEqual({ name: 'welcome', query: { next: '/deck/123' } })
    })

    test('a signed-in visitor is allowed through to a shell URL', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      const to = resolveTo('/dashboard')

      const result = await capturedGuard(to)

      expect(result).toBeUndefined()
    })

    test('a pending-deletion member is NOT diverted — auth passes and the shell route is allowed through', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      mockMemberStore.pending_deletion = true
      const to = resolveTo('/dashboard')

      const result = await capturedGuard(to)

      expect(result).toBeUndefined()
    })
  })

  // ── guestOnly ──────────────────────────────────────────────────────────────

  describe('guestOnly', () => {
    test('a signed-in visitor navigating to /welcome is redirected to dashboard', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      mockIsPasswordRecoveryUrl.mockReturnValue(false)
      const to = resolveTo('/welcome')

      const result = await capturedGuard(to)

      expect(result).toEqual({ name: 'dashboard' })
    })

    test('a signed-out visitor stays on /welcome (no redirect)', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(false)
      const to = resolveTo('/welcome')

      const result = await capturedGuard(to)

      expect(result).toBeUndefined()
    })

    test('is skipped on a password-recovery link, so an authenticated visitor still lands on /welcome', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      mockIsPasswordRecoveryUrl.mockReturnValue(true)
      const to = resolveTo('/welcome')

      const result = await capturedGuard(to)

      expect(result).toBeUndefined()
    })
  })

  // ── no policy: /privacy, /terms ────────────────────────────────────────────

  describe('routes with no policy meta', () => {
    test('/privacy allows a signed-in visitor through untouched', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      const to = resolveTo('/privacy')

      const result = await capturedGuard(to)

      expect(result).toBeUndefined()
    })

    test('/terms allows a signed-in visitor through untouched', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      const to = resolveTo('/terms')

      const result = await capturedGuard(to)

      expect(result).toBeUndefined()
    })
  })

  // ── capability ─────────────────────────────────────────────────────────────

  describe('capability', () => {
    test('a non-admin (useCan().useAudioReader false) opening the lesson route is redirected to dashboard', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      mockUseCan.mockReturnValue({ useAudioReader: { value: false } })
      const to = resolveTo('/audio-reader/collection/1/lesson/2')

      const result = await capturedGuard(to)

      expect(result).toEqual({ name: 'dashboard' })
    })

    test('an admin (useCan().useAudioReader true) is allowed through to the lesson route', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      mockUseCan.mockReturnValue({ useAudioReader: { value: true } })
      const to = resolveTo('/audio-reader/collection/1/lesson/2')

      const result = await capturedGuard(to)

      expect(result).toBeUndefined()
    })

    test('reads the admin rule from useCan(), not a hand-copied member.role check', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      mockMemberStore.role = 'admin' // if the guard ever reads this directly, it would wrongly pass
      mockUseCan.mockReturnValue({ useAudioReader: { value: false } })
      const to = resolveTo('/audio-reader/collection/1/lesson/2')

      const result = await capturedGuard(to)

      expect(mockUseCan).toHaveBeenCalled()
      expect(result).toEqual({ name: 'dashboard' })
    })

    test('resolves the member row before reading the capability, awaiting prefetchMemberById', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(true)
      let resolvePrefetch
      mockPrefetchMemberById.mockReturnValueOnce(
        new Promise((resolve) => {
          resolvePrefetch = resolve
        })
      )
      mockUseCan.mockReturnValue({ useAudioReader: { value: true } })
      const to = resolveTo('/audio-reader/collection/1/lesson/2')

      const resultPromise = capturedGuard(to)
      await Promise.resolve()
      expect(mockUseCan).not.toHaveBeenCalled()

      resolvePrefetch()
      const result = await resultPromise

      expect(mockUseCan).toHaveBeenCalled()
      expect(result).toBeUndefined()
    })

    // A reload of the lesson used to bounce to the dashboard: the launch flags
    // hadn't loaded, so isLive answered its `false` fallback.
    test('resolves the launch flags before reading the capability, awaiting prefetchResolvedCapabilities', async () => {
      let resolveFlags
      mockPrefetchResolvedCapabilities.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFlags = resolve
        })
      )
      const to = resolveTo('/audio-reader/collection/1/lesson/2')

      const resultPromise = capturedGuard(to)
      await Promise.resolve()
      await Promise.resolve()
      expect(mockUseCan).not.toHaveBeenCalled()

      resolveFlags()
      const result = await resultPromise

      expect(mockUseCan).toHaveBeenCalled()
      expect(result).toBeUndefined()
    })
  })

  // ── policy order: auth → guestOnly → capability, first failure wins ───────

  describe('policy order', () => {
    test('a signed-out visitor to the lesson route fails on auth and never reaches the capability check', async () => {
      mockSessionStore.ensureResolved.mockResolvedValue(false)
      const to = resolveTo('/audio-reader/collection/1/lesson/2')

      const result = await capturedGuard(to)

      expect(result).toEqual({
        name: 'welcome',
        query: { next: '/audio-reader/collection/1/lesson/2' }
      })
      expect(mockUseCan).not.toHaveBeenCalled()
      expect(mockPrefetchMemberById).not.toHaveBeenCalled()
    })
  })

  // ── marketing pageview tracking ─────────────────────────────────────────────

  describe('marketing pageview tracking', () => {
    test('registers exactly one afterEach hook', () => {
      expect(typeof afterEachHolder.current).toBe('function')
    })

    test.each([['/welcome'], ['/privacy'], ['/terms']])(
      '%s is marked marketing and counts a pageview',
      (path) => {
        const to = resolveTo(path)

        afterEachHolder.current(to)

        expect(mockTrackPageview).toHaveBeenCalledTimes(1)
      }
    )

    test.each([
      ['/dashboard'],
      ['/deck/123'],
      ['/audio-reader/collection/1/lesson/2'],
      ['/auth/callback']
    ])('%s is not marked marketing and does not count a pageview', (path) => {
      const to = resolveTo(path)

      afterEachHolder.current(to)

      expect(mockTrackPageview).not.toHaveBeenCalled()
    })
  })

  describe('pull-to-refresh', () => {
    test.each([['/dashboard'], ['/deck/123']])('%s is refreshable', (path) => {
      expect(resolveTo(path).meta.refreshable).toBe(true)
    })

    test.each([
      ['/welcome'],
      ['/privacy'],
      ['/terms'],
      ['/auth/callback'],
      ['/audio-reader/collection/1/lesson/2']
    ])('%s is not refreshable', (path) => {
      expect(resolveTo(path).meta.refreshable).toBeUndefined()
    })
  })
  describe('modal preload', () => {
    test('a dashboard visit preloads the shell and dashboard modals once each', () => {
      preloadGuard(resolveTo('/dashboard'))

      expect(mockPreloadModals).toHaveBeenCalledWith([
        'settings',
        'account-access',
        'admin',
        'feedback',
        'study-session',
        'deck-settings',
        'collection-create',
        'collection-edit',
        'upload-lesson'
      ])
    })

    test('a deck visit preloads the shell modals plus deck settings', () => {
      preloadGuard(resolveTo('/deck/123'))

      expect(mockPreloadModals).toHaveBeenCalledWith([
        'settings',
        'account-access',
        'admin',
        'feedback',
        'study-session',
        'deck-settings'
      ])
    })

    test('the lesson route preloads only the shell modals', () => {
      preloadGuard(resolveTo('/audio-reader/collection/1/lesson/2'))

      expect(mockPreloadModals).toHaveBeenCalledWith([
        'settings',
        'account-access',
        'admin',
        'feedback',
        'study-session'
      ])
    })

    test('a marketing page preloads no modals', () => {
      preloadGuard(resolveTo('/welcome'))

      expect(mockPreloadModals).toHaveBeenCalledWith([])
    })

    test('navigation does not resolve until the preload settles', async () => {
      const preload = deferred()
      mockPreloadModals.mockReturnValueOnce(preload.promise)
      let resolved = false

      preloadGuard(resolveTo('/dashboard'))
      const resolving = guardHolder.before_resolve().then(() => (resolved = true))
      await Promise.resolve()
      expect(resolved).toBe(false)

      preload.resolve([])
      await resolving

      expect(resolved).toBe(true)
    })

    test('navigation fails when a preload fails', async () => {
      const preload = deferred()
      mockPreloadModals.mockReturnValueOnce(preload.promise)

      preloadGuard(resolveTo('/dashboard'))
      const resolving = guardHolder.before_resolve()
      preload.reject(new Error('chunk failed'))

      await expect(resolving).rejects.toThrow('chunk failed')
    })
  })
})
