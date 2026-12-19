import './styles/main.css'
import App from './App.vue'
import router from './router'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { PiniaColada, PiniaColadaQueryHooksPlugin } from '@pinia/colada'
import { i18n } from '@/i18n'
import { vSfx } from '@/sfx/directive'
import { sessionEvents, setSignedInDestination, useSessionStore } from '@/stores/session'
import { useMotionStore } from '@/stores/motion'
import { clearPersistedSession } from '@/composables/study-session'
import { consumeReturnDestination } from '@/composables/return-destination'
import { useTracking } from '@/composables/tracking'
import { installExternalLinks } from '@/platform/links'
import { createLayoutContext, openPaintGateAfterFirstRender, pickMeasurer } from '@/layout-context'
import { installModals } from '@/overlay'
import { finishEnginePlugin } from '@/components/ui-kit/finish-layer'
import { deviceDatabasePlugin } from '@/composables/device-database'
import { deviceWrites } from '@/data/device-writes'
import { announceMemberLoaded } from '@/api/members'
import { changePullerPlugin } from '@/composables/change-puller'
import { changeSenderPlugin } from '@/composables/change-sender'
import { MODALS } from '@/modals'

// The router's own scrollBehavior (savedPosition ?? {top: 0}) only runs on
// client-side navigations — a hard refresh bypasses it entirely and falls to
// the browser's native restoration, which tries to replay the last scrollY
// for this URL. Dashboard content height is query-loaded and genuinely
// changes during boot, so a native restore against a transient or
// previously-taller page gets clamped to the bottom once layout settles.
// Disabling it makes a refresh always start at the top, matching what the
// route-level fallback already assumes.
if ('scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual'
}

window.addEventListener('vite:preloadError', () => {
  const reload_key = 'stale-chunk-reload'

  if (sessionStorage.getItem(reload_key)) return

  sessionStorage.setItem(reload_key, '1')
  window.location.reload()
})

installExternalLinks()

const measurer = pickMeasurer()
createLayoutContext(measurer)

const app = createApp(App)
const pinia = createPinia()
const device_database = deviceDatabasePlugin({ writes: deviceWrites })
const change_sender = changeSenderPlugin()
const change_puller = changePullerPlugin()

app.use(pinia)
app.use(device_database)

const motion = useMotionStore(pinia)
const finish_engine = finishEnginePlugin({
  live: motion.factors.finish_live,
  resident: motion.factors.finish_resident
})

app.use(finish_engine)
app.use(i18n)

installModals(MODALS)
app.use(router)

// Deferred to call-time: the store's own setup() calls useI18n()/useRouter(),
// which only work while a component is being set up. Resolving it here would
// create the store before any component exists. By the time a query/mutation
// actually errors, the router guard has already triggered its first (and
// only) real construction, so this just looks up the cached instance.
function handleAuthError(error: unknown) {
  useSessionStore(pinia).handleAuthError(error)
}

app.use(PiniaColada, {
  plugins: [
    PiniaColadaQueryHooksPlugin({ onError: handleAuthError, onSuccess: announceMemberLoaded })
  ],
  mutationOptions: { onError: handleAuthError }
})

app.use(change_sender)
app.use(change_puller)

function trackSignupCompleted() {
  const tracking = useTracking()

  tracking.trackSignupCompleted()
}

sessionEvents.reset.on(clearPersistedSession)
sessionEvents.signedIn.on(clearPersistedSession)
sessionEvents.newAccount.on(trackSignupCompleted)
setSignedInDestination(consumeReturnDestination)

app.directive('sfx', vSfx)

motion.load()

app.mount('#app')

sessionStorage.removeItem('stale-chunk-reload')

openPaintGateAfterFirstRender(router)
