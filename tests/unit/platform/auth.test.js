import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'

const { mockAuthenticate, runtime } = vi.hoisted(() => ({
  mockAuthenticate: vi.fn(),
  runtime: { native: false }
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => runtime.native },
  registerPlugin: (name) => (name === 'WebAuthSession' ? { authenticate: mockAuthenticate } : {})
}))

const FLAG = 'oauth-popup-pending'
const WEB_REDIRECT = 'http://localhost:5173/auth/callback'
const PROVIDER_URL = 'https://accounts.example.com/o/oauth2/auth?client=taroflash'

async function loadAuth(native) {
  runtime.native = native
  vi.resetModules()
  return import('@/platform/auth')
}

function startReturning(url, error = null) {
  return vi.fn(() => Promise.resolve({ data: url === null ? null : { url }, error }))
}

const mockSetSession = vi.fn()
const mockWaitForSignIn = vi.fn()
const session = { setSession: mockSetSession, waitForSignIn: mockWaitForSignIn }

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function settledState(promise) {
  const pending = Symbol('pending')
  const result = await Promise.race([promise, Promise.resolve().then(() => pending)])
  return result === pending ? 'pending' : result
}

beforeEach(() => {
  mockSetSession.mockReset()
  mockWaitForSignIn.mockReset()
  mockWaitForSignIn.mockResolvedValue(undefined)
  mockAuthenticate.mockReset()
  window.localStorage.removeItem(FLAG)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  window.localStorage.removeItem(FLAG)
  runtime.native = false
})

describe('consumeOAuthPopupFlag on the web', () => {
  test('reports a pending popup once and clears it', async () => {
    const { consumeOAuthPopupFlag } = await loadAuth(false)
    window.localStorage.setItem(FLAG, '1')

    expect(consumeOAuthPopupFlag()).toBe(true)
    expect(window.localStorage.getItem(FLAG)).toBe(null)
    expect(consumeOAuthPopupFlag()).toBe(false)
  })

  test('reports no popup when the flag is absent', async () => {
    const { consumeOAuthPopupFlag } = await loadAuth(false)
    expect(consumeOAuthPopupFlag()).toBe(false)
  })
})

describe('consumeOAuthPopupFlag in the app', () => {
  test('reports no popup even when the flag is set', async () => {
    const { consumeOAuthPopupFlag } = await loadAuth(true)
    window.localStorage.setItem(FLAG, '1')

    expect(consumeOAuthPopupFlag()).toBe(false)
  })
})

describe('runOAuthFlow on the web', () => {
  let inner_width_descriptor
  let popup
  let open

  function setViewport({ coarse, width }) {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      media: query,
      matches: query === '(pointer: coarse)' ? coarse : false
    }))
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })
  }

  beforeEach(() => {
    inner_width_descriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    popup = { closed: false }
    open = vi.spyOn(window, 'open').mockImplementation(() => popup)
    setViewport({ coarse: false, width: 1024 })
  })

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', inner_width_descriptor)
    history.replaceState(null, '', window.location.pathname + window.location.search)
  })

  describe('full redirect', () => {
    test('a coarse pointer redirects the whole page', async () => {
      setViewport({ coarse: true, width: 1024 })
      const { runOAuthFlow } = await loadAuth(false)
      const start = startReturning(PROVIDER_URL)

      expect(await runOAuthFlow(start, 'signed-in', session)).toBe('completed')
      expect(start).toHaveBeenCalledTimes(1)
      expect(start).toHaveBeenCalledWith({ redirectTo: WEB_REDIRECT })
      expect(open).not.toHaveBeenCalled()
      expect(window.localStorage.getItem(FLAG)).toBe(null)
    })

    test('a narrow window redirects the whole page', async () => {
      setViewport({ coarse: false, width: 500 })
      const { runOAuthFlow } = await loadAuth(false)
      const start = startReturning(PROVIDER_URL)

      expect(await runOAuthFlow(start, 'popup-closed', session)).toBe('completed')
      expect(start).toHaveBeenCalledWith({ redirectTo: WEB_REDIRECT })
      expect(open).not.toHaveBeenCalled()
    })

    test('clears a flag left by an abandoned popup', async () => {
      setViewport({ coarse: true, width: 1024 })
      window.localStorage.setItem(FLAG, '1')
      const { runOAuthFlow } = await loadAuth(false)

      await runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)

      expect(window.localStorage.getItem(FLAG)).toBe(null)
    })

    test('rejects with the start error', async () => {
      setViewport({ coarse: true, width: 1024 })
      const { runOAuthFlow } = await loadAuth(false)
      const failure = new Error('provider disabled')

      await expect(runOAuthFlow(startReturning(null, failure), 'signed-in', session)).rejects.toBe(
        failure
      )
    })
  })

  describe('popup', () => {
    test('opens a centred popup at the provider URL and sets the flag', async () => {
      const { runOAuthFlow } = await loadAuth(false)
      const start = startReturning(PROVIDER_URL)

      const flow = runOAuthFlow(start, 'signed-in', session)
      await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(1))

      const left = window.screenX + (window.outerWidth - 500) / 2
      const top = window.screenY + (window.outerHeight - 600) / 2
      expect(start).toHaveBeenCalledWith({ redirectTo: WEB_REDIRECT, skipBrowserRedirect: true })
      expect(open).toHaveBeenCalledWith(
        PROVIDER_URL,
        'oauthFlow',
        `width=500,height=600,left=${left},top=${top},scrollbars=yes,resizable=yes`
      )
      expect(window.localStorage.getItem(FLAG)).toBe('1')

      expect(await flow).toBe('completed')
    })

    test('signed-in waits for the session to sign in', async () => {
      const signIn = deferred()
      mockWaitForSignIn.mockReturnValue(signIn.promise)
      const { runOAuthFlow } = await loadAuth(false)

      const flow = runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)
      await vi.waitFor(() => expect(mockWaitForSignIn).toHaveBeenCalledTimes(1))
      expect(await settledState(flow)).toBe('pending')

      signIn.resolve()
      expect(await flow).toBe('completed')
    })

    test('signed-in rejects with the sign-in wait error', async () => {
      const failure = new Error('OAuth timed out')
      mockWaitForSignIn.mockRejectedValue(failure)
      const { runOAuthFlow } = await loadAuth(false)

      await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).rejects.toBe(
        failure
      )
    })

    test('popup-closed completes once the popup closes', async () => {
      vi.useFakeTimers()
      const { runOAuthFlow } = await loadAuth(false)

      const flow = runOAuthFlow(startReturning(PROVIDER_URL), 'popup-closed', session)
      await flushPromises()
      expect(open).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(1500)
      expect(await settledState(flow)).toBe('pending')

      popup.closed = true
      vi.advanceTimersByTime(500)

      expect(await flow).toBe('completed')
      expect(mockWaitForSignIn).not.toHaveBeenCalled()
      expect(vi.getTimerCount()).toBe(0)
    })

    test('popup-closed times out after five minutes', async () => {
      vi.useFakeTimers()
      const { runOAuthFlow } = await loadAuth(false)

      const flow = runOAuthFlow(startReturning(PROVIDER_URL), 'popup-closed', session)
      const outcome = flow.catch((error) => error)
      await flushPromises()
      expect(open).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(5 * 60 * 1000)

      expect((await outcome).message).toBe('OAuth timed out')
      expect(vi.getTimerCount()).toBe(0)
    })

    test('falls back to a full redirect when the popup is blocked', async () => {
      open.mockImplementation(() => null)
      const { runOAuthFlow } = await loadAuth(false)

      expect(await runOAuthFlow(startReturning('#oauth-fallback'), 'signed-in', session)).toBe(
        'completed'
      )
      expect(window.location.hash).toBe('#oauth-fallback')
      expect(window.localStorage.getItem(FLAG)).toBe(null)
      expect(mockWaitForSignIn).not.toHaveBeenCalled()
    })

    test('falls back to a full redirect when the popup closes at once', async () => {
      popup.closed = true
      const { runOAuthFlow } = await loadAuth(false)

      expect(await runOAuthFlow(startReturning('#oauth-closed'), 'popup-closed', session)).toBe(
        'completed'
      )
      expect(window.location.hash).toBe('#oauth-closed')
      expect(window.localStorage.getItem(FLAG)).toBe(null)
    })

    test('rejects with the start error', async () => {
      const { runOAuthFlow } = await loadAuth(false)
      const failure = new Error('provider disabled')

      await expect(
        runOAuthFlow(startReturning(PROVIDER_URL, failure), 'signed-in', session)
      ).rejects.toBe(failure)
      expect(open).not.toHaveBeenCalled()
    })

    test('rejects when no URL is returned', async () => {
      const { runOAuthFlow } = await loadAuth(false)

      await expect(runOAuthFlow(startReturning(null), 'signed-in', session)).rejects.toThrow(
        'No URL returned'
      )
      expect(open).not.toHaveBeenCalled()
    })
  })
})

describe('runOAuthFlow in the app', () => {
  const CALLBACK = 'taroflash://auth/callback'
  let open

  beforeEach(() => {
    open = vi.spyOn(window, 'open').mockImplementation(() => null)
    mockSetSession.mockResolvedValue(undefined)
  })

  test('opens the sign-in sheet and sets the session from the callback tokens', async () => {
    mockAuthenticate.mockResolvedValue({
      url: `${CALLBACK}#access_token=access-1&refresh_token=refresh-1&token_type=bearer`
    })
    const { runOAuthFlow } = await loadAuth(true)
    const start = startReturning(PROVIDER_URL)

    expect(await runOAuthFlow(start, 'signed-in', session)).toBe('completed')
    expect(start).toHaveBeenCalledWith({ redirectTo: CALLBACK, skipBrowserRedirect: true })
    expect(mockAuthenticate).toHaveBeenCalledWith({
      url: PROVIDER_URL,
      callbackScheme: 'taroflash'
    })
    expect(mockSetSession).toHaveBeenCalledWith({
      access_token: 'access-1',
      refresh_token: 'refresh-1'
    })
    expect(open).not.toHaveBeenCalled()
    expect(window.localStorage.getItem(FLAG)).toBe(null)
  })

  test('popup-closed takes the same sheet flow', async () => {
    mockAuthenticate.mockResolvedValue({
      url: `${CALLBACK}#access_token=access-2&refresh_token=refresh-2`
    })
    const { runOAuthFlow } = await loadAuth(true)

    expect(await runOAuthFlow(startReturning(PROVIDER_URL), 'popup-closed', session)).toBe(
      'completed'
    )
    expect(mockSetSession).toHaveBeenCalledWith({
      access_token: 'access-2',
      refresh_token: 'refresh-2'
    })
  })

  test('rejects with the callback error description', async () => {
    mockAuthenticate.mockResolvedValue({
      url: `${CALLBACK}#error=access_denied&error_description=Access+denied`
    })
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).rejects.toThrow(
      'Access denied'
    )
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('rejects with an error description GoTrue put in the query string', async () => {
    mockAuthenticate.mockResolvedValue({
      url: `${CALLBACK}?error=server_error&error_description=Identity+is+already+linked+to+another+user`
    })
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).rejects.toThrow(
      'Identity is already linked to another user'
    )
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('prefers the hash error description over the query string', async () => {
    mockAuthenticate.mockResolvedValue({
      url: `${CALLBACK}?error_description=From+query#error_description=From+hash`
    })
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).rejects.toThrow(
      'From hash'
    )
  })

  test('rejects when the callback has no refresh token', async () => {
    mockAuthenticate.mockResolvedValue({ url: `${CALLBACK}#access_token=access-1` })
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).rejects.toThrow(
      'No session returned'
    )
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('rejects when the callback has no tokens at all', async () => {
    mockAuthenticate.mockResolvedValue({ url: CALLBACK })
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).rejects.toThrow(
      'No session returned'
    )
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('rejects with the setSession error', async () => {
    const failure = new Error('invalid refresh token')
    mockSetSession.mockRejectedValue(failure)
    mockAuthenticate.mockResolvedValue({
      url: `${CALLBACK}#access_token=access-1&refresh_token=refresh-1`
    })
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).rejects.toBe(
      failure
    )
  })

  test('resolves cancelled when the member cancels the sheet', async () => {
    mockAuthenticate.mockResolvedValue({ url: null })
    const { runOAuthFlow } = await loadAuth(true)

    expect(await runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).toBe('cancelled')
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('resolves cancelled when the sheet returns no url field', async () => {
    mockAuthenticate.mockResolvedValue({})
    const { runOAuthFlow } = await loadAuth(true)

    expect(await runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).toBe('cancelled')
  })

  test('rejects with the sheet error and sets no session', async () => {
    const failure = new Error('sheet failed')
    mockAuthenticate.mockRejectedValue(failure)
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in', session)).rejects.toBe(
      failure
    )
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('rejects with the start error before opening the sheet', async () => {
    const failure = new Error('provider disabled')
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(null, failure), 'signed-in', session)).rejects.toBe(
      failure
    )
    expect(mockAuthenticate).not.toHaveBeenCalled()
  })

  test('rejects when no URL is returned', async () => {
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(null), 'signed-in', session)).rejects.toThrow(
      'No URL returned'
    )
    expect(mockAuthenticate).not.toHaveBeenCalled()
  })
})
