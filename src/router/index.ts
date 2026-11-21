import { createRouter, createWebHistory, type RouteLocationNormalized } from 'vue-router'
import { useSessionStore } from '@/stores/session'
import { useMemberStore } from '@/stores/member'
import { useCan } from '@/composables/can'
import { isPasswordRecoveryUrl } from '@/api/session'
import { prefetchMemberById } from '@/api/members'
import { prefetchResolvedCapabilities } from '@/api/capabilities'
import { useTracking } from '@/composables/tracking'
import { Authenticated as AuthenticatedView } from '@/views/app-shell'
import { preloadModals, type ModalKey } from '@/overlay'

const WelcomeView = () => import('@/views/welcome/index.vue')
const PrivacyPolicyView = () => import('@/views/privacy-policy.vue')
const TermsOfServiceView = () => import('@/views/terms-of-service.vue')
const AuthCallbackView = () => import('@/views/auth').then((module) => module.Callback)
const Dashboard = () => import('@/views/dashboard/index.vue')
const DeckView = () => import('@/views/deck/deck-view.vue')
const LessonView = () => import('@/views/reader/index.vue')

declare module 'vue-router' {
  /**
   * Per-route checkpoint policies the single `beforeEach` below reads,
   * instead of hardcoding exceptions per route.
   */
  interface RouteMeta {
    /** Signed-in-only: a signed-out visitor is bounced to sign-in. */
    requiresAuth?: boolean
    /** Marketing/auth surface: a signed-in visitor is sent into the app. */
    guestOnly?: boolean
    /** Gated screen: the named `useCan` capability must be true to enter. */
    capability?: 'useAudioReader'
    /** Public marketing page: counted as a Plausible pageview. */
    marketing?: boolean
    /** App-only: turns on pull-to-refresh in the iOS app, which refetches every query; does nothing on the web. */
    refreshable?: boolean
    modals?: ModalKey[]
  }
}

/**
 * Resolves the member row before the capability check reads any field off it.
 *
 * The store is a projection of a query App.vue starts reactively and nothing
 * awaits, so a direct URL hit can otherwise read an empty role mid-restore.
 * Colada dedupes, so this joins the in-flight fetch rather than issuing a
 * second one.
 */
async function resolveMember() {
  const id = useSessionStore().user?.id
  if (id) await prefetchMemberById(id).catch(() => {})

  return useMemberStore()
}

/**
 * Resolves the caller's launch flags before a capability check reads them, for
 * the same reason: on a direct URL hit or a reload `isLive` would otherwise answer
 * its pre-load fallback, which for a launch flag is `false`.
 */
async function resolveCapabilities() {
  await prefetchResolvedCapabilities().catch(() => {})
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  /**
   * The app scrolls the page, not inner containers, so reset to the top on
   * each navigation — including chapter-to-chapter param changes — and
   * restore the saved position on back/forward.
   */
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 }
  },
  routes: [
    {
      path: '/welcome',
      name: 'welcome',
      component: WelcomeView,
      meta: { guestOnly: true, marketing: true }
    },
    {
      path: '/privacy',
      name: 'privacy-policy',
      component: PrivacyPolicyView,
      meta: { marketing: true }
    },
    {
      path: '/terms',
      name: 'terms-of-service',
      component: TermsOfServiceView,
      meta: { marketing: true }
    },
    {
      path: '/auth/callback',
      name: 'auth-callback',
      component: AuthCallbackView
    },
    {
      path: '/',
      name: 'authenticated',
      component: AuthenticatedView,
      redirect: '/dashboard',
      // Merged onto every child, so the whole shell is signed-in-only.
      meta: {
        requiresAuth: true,
        modals: ['settings', 'account-access', 'admin', 'study-session']
      },
      children: [
        {
          path: 'dashboard',
          name: 'dashboard',
          component: Dashboard,
          meta: {
            refreshable: true,
            modals: [
              'study-session',
              'settings',
              'deck-settings',
              'collection-create',
              'collection-edit',
              'upload-lesson'
            ]
          }
        },
        {
          path: 'deck/:id',
          name: 'deck',
          component: DeckView,
          props: true,
          meta: { refreshable: true, modals: ['study-session', 'deck-settings'] }
        },
        {
          path: 'audio-reader/collection/:collectionId/lesson/:lessonId',
          name: 'lesson',
          component: LessonView,
          props: true,
          meta: { capability: 'useAudioReader' }
        }
      ]
    }
  ]
})

/**
 * The single auth checkpoint every navigation passes through — each route's
 * declared policies run in turn, first failure wins. Identity resolves once
 * via the session store's memoized `ensureResolved()`; only the capability
 * check pays for the member row.
 */
router.beforeEach(async (to) => {
  const session = useSessionStore()

  // Signed-in-only screen reached while signed out: bounce to sign-in, carrying where they were headed so it survives the round trip.
  if (to.meta.requiresAuth && !(await session.ensureResolved())) {
    return { name: 'welcome', query: { next: to.fullPath } }
  }

  // Marketing/auth page reloaded while signed in: jump to the app — skipped on a password-recovery link so the reset dialog on /welcome stays reachable.
  if (to.meta.guestOnly && !isPasswordRecoveryUrl() && (await session.ensureResolved())) {
    return { name: 'dashboard' }
  }

  // Gated screen: resolve the member row and the launch flags, then defer to useCan.
  if (to.meta.capability) {
    await Promise.all([resolveMember(), resolveCapabilities()])
    if (!useCan()[to.meta.capability].value) return { name: 'dashboard' }
  }
})

function modalKeysOf(to: RouteLocationNormalized): ModalKey[] {
  const keys = to.matched.flatMap((record) => record.meta.modals ?? [])

  return [...new Set(keys)]
}

type PreloadOutcome = { ok: true } | { ok: false; error: unknown }

let modal_preload: Promise<PreloadOutcome> = Promise.resolve({ ok: true })

router.beforeEach((to) => {
  const keys = modalKeysOf(to)

  modal_preload = preloadModals(keys).then(
    (): PreloadOutcome => ({ ok: true }),
    (error: unknown): PreloadOutcome => ({ ok: false, error })
  )
})

router.beforeResolve(async () => {
  const outcome = await modal_preload

  if (!outcome.ok) throw outcome.error
})

const { trackPageview } = useTracking()

// Fires after navigation settles, so only pages actually reached are counted.
router.afterEach((to) => {
  if (to.meta.marketing) trackPageview()
})

export default router
