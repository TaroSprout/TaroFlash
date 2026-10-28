import { Capacitor, registerPlugin } from '@capacitor/core'
import { supabase } from '@/supabase-client'

/**
 * Where an auth email or consent screen sends the browser back to — the machine
 * you're testing from in dev, the production URL everywhere else.
 */
function buildRedirectUrl(path: string, prodUrl: string): string {
  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost'
  ) {
    return `http://${window.location.hostname}:5173${path}` // Keep 5173 equal to PORT in scripts/ios-dev.mjs and the dev server's port; change them together.
  }

  return prodUrl
}

const AUTH_REDIRECT_URL = buildRedirectUrl('/auth/callback', import.meta.env.VITE_AUTH_REDIRECT_URL)

const APP_AUTH_CALLBACK_SCHEME = 'taroflash' // Keep the redirect URL built from this in the allowed redirect URLs of supabase/config.toml and the Supabase project.
const APP_AUTH_REDIRECT_URL = `${APP_AUTH_CALLBACK_SCHEME}://auth/callback`

const POPUP_WIDTH = 500
const POPUP_HEIGHT = 600

function openAuthPopupWeb(url: string): Window | null {
  const left = window.screenX + (window.outerWidth - POPUP_WIDTH) / 2
  const top = window.screenY + (window.outerHeight - POPUP_HEIGHT) / 2
  const features = `width=${POPUP_WIDTH},height=${POPUP_HEIGHT},left=${left},top=${top},scrollbars=yes,resizable=yes`
  return window.open(url, 'oauthFlow', features)
}

type WebAuthSessionPlugin = {
  authenticate(options: { url: string; callbackScheme: string }): Promise<{ url: string | null }>
}

const WebAuthSession = registerPlugin<WebAuthSessionPlugin>('WebAuthSession')

/**
 * Opens the system sign-in sheet at `url` and resolves to the callback URL, or
 * `null` when the member cancels.
 */
async function authenticate(url: string, callbackScheme: string): Promise<string | null> {
  const result = await WebAuthSession.authenticate({ url, callbackScheme })
  return result.url ?? null
}

function prefersFullRedirect(): boolean {
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768
}

type StartOAuth = (options: {
  redirectTo: string
  skipBrowserRedirect?: boolean
}) => Promise<{ data: { url: string | null } | null; error: unknown }>

type OAuthFlowResult = 'completed' | 'cancelled'

// Trap: the consent screen severs the popup's link to the window that opened it
const OAUTH_POPUP_FLAG = 'oauth-popup-pending'

function clearOAuthPopupFlag(): void {
  window.localStorage.removeItem(OAUTH_POPUP_FLAG)
}

function consumeOAuthPopupFlagWeb(): boolean {
  const pending = window.localStorage.getItem(OAUTH_POPUP_FLAG) === '1'
  clearOAuthPopupFlag()
  return pending
}

// The app signs in through the system sheet and never opens a popup.
function consumeOAuthPopupFlagApp(): boolean {
  return false
}

/**
 * Whether this page load is the return leg of a sign-in popup. Reading it
 * clears it.
 */
export const consumeOAuthPopupFlag: () => boolean = Capacitor.isNativePlatform()
  ? consumeOAuthPopupFlagApp
  : consumeOAuthPopupFlagWeb

function sessionTokensFromCallback(callback_url: string): {
  access_token: string
  refresh_token: string
} {
  const hash = new URL(callback_url).hash.slice(1)
  const fragment = new URLSearchParams(hash)

  const errorDescription = fragment.get('error_description')
  if (errorDescription) throw new Error(errorDescription)

  const access_token = fragment.get('access_token')
  const refresh_token = fragment.get('refresh_token')

  if (!access_token || !refresh_token) {
    throw new Error('No session returned')
  }

  return { access_token, refresh_token }
}

async function runOAuthFlowApp(start: StartOAuth): Promise<OAuthFlowResult> {
  const { data, error } = await start({
    redirectTo: APP_AUTH_REDIRECT_URL,
    skipBrowserRedirect: true
  })

  if (error || !data?.url) {
    throw error ?? new Error('No URL returned')
  }

  const callbackUrl = await authenticate(data.url, APP_AUTH_CALLBACK_SCHEME)
  if (!callbackUrl) return 'cancelled'

  const tokens = sessionTokensFromCallback(callbackUrl)
  const { error: sessionError } = await supabase.auth.setSession(tokens)
  if (sessionError) throw sessionError

  return 'completed'
}

async function runOAuthFlowWeb(
  start: StartOAuth,
  waitFor: 'signed-in' | 'popup-closed'
): Promise<OAuthFlowResult> {
  // An abandoned popup leaves the flag behind, where it would misfire on the next attempt.
  clearOAuthPopupFlag()

  if (prefersFullRedirect()) {
    const { error } = await start({ redirectTo: AUTH_REDIRECT_URL })
    if (error) throw error
    return 'completed'
  }

  const { data, error } = await start({ redirectTo: AUTH_REDIRECT_URL, skipBrowserRedirect: true })

  if (error || !data?.url) {
    throw error ?? new Error('No URL returned')
  }

  const popup = openAuthPopupWeb(data.url)

  if (!popup || popup.closed || typeof popup.closed === 'undefined') { // Keep the typeof check: a blocker can return null, an already-closed window or a stub whose closed is undefined, and all three fall back to a full redirect.
    window.location.href = data.url
    return 'completed'
  }

  window.localStorage.setItem(OAUTH_POPUP_FLAG, '1')

  return waitFor === 'popup-closed' ? waitForPopupClosed(popup) : waitForSignIn()
}

const OAUTH_TIMEOUT_MS = 5 * 60 * 1000

function waitForPopupClosed(popup: Window): Promise<OAuthFlowResult> {
  return new Promise((resolve, reject) => {
    const interval = window.setInterval(() => {
      if (!popup.closed) return

      cleanup()
      resolve('completed')
    }, 500)
    const timeout = window.setTimeout(() => {
      cleanup()
      reject(new Error('OAuth timed out'))
    }, OAUTH_TIMEOUT_MS)

    function cleanup() {
      window.clearInterval(interval)
      window.clearTimeout(timeout)
    }
  })
}

function waitForSignIn(): Promise<OAuthFlowResult> {
  return new Promise((resolve, reject) => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'SIGNED_IN' || !session) return

      cleanup()
      resolve('completed')
    })
    const timeout = window.setTimeout(() => {
      cleanup()
      reject(new Error('OAuth timed out'))
    }, OAUTH_TIMEOUT_MS)

    function cleanup() {
      sub.subscription.unsubscribe()
      window.clearTimeout(timeout)
    }
  })
}

/**
 * Runs a Google flow in the system sign-in sheet in the app, and on the web in
 * a popup, or as a full-page redirect on a phone.
 *
 * Signing in finishes on the sign-in event. Adding a new sign-in method to an
 * account fires no such event, so that variant waits for the popup to close.
 */
export const runOAuthFlow: (
  start: StartOAuth,
  waitFor: 'signed-in' | 'popup-closed'
) => Promise<OAuthFlowResult> = Capacitor.isNativePlatform() ? runOAuthFlowApp : runOAuthFlowWeb
