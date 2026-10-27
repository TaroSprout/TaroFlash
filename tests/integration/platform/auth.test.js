import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { mockSetSession, mockOnAuthStateChange, mockUnsubscribe, mockAuthenticate, runtime } =
  vi.hoisted(() => ({
    mockSetSession: vi.fn(),
    mockOnAuthStateChange: vi.fn(),
    mockUnsubscribe: vi.fn(),
    mockAuthenticate: vi.fn(),
    runtime: { native: false }
  }))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => runtime.native },
  registerPlugin: (name) => (name === 'WebAuthSession' ? { authenticate: mockAuthenticate } : {})
}))

vi.mock('@/supabase-client', () => ({
  supabase: {
    auth: { setSession: mockSetSession, onAuthStateChange: mockOnAuthStateChange }
  }
}))

const FLAG = 'oauth-popup-pending'
const WEB_REDIRECT = 'http://localhost:5173/auth/callback'
const PROVIDER_URL = 'https://accounts.example.com/o/oauth2/auth?client=taroflash'

let loads = 0

async function loadAuth(native) {
  runtime.native = native
  return import(/* @vite-ignore */ `/src/platform/auth.ts?case=${++loads}`)
}

function startReturning(url, error = null) {
  return vi.fn(() => Promise.resolve({ data: url === null ? null : { url }, error }))
}

async function flushMicrotasks() {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

async function settledState(promise) {
  const pending = Symbol('pending')
  const result = await Promise.race([promise, Promise.resolve().then(() => pending)])
  return result === pending ? 'pending' : result
}

beforeEach(() => {
  mockSetSession.mockReset()
  mockAuthenticate.mockReset()
  mockUnsubscribe.mockReset()
  mockOnAuthStateChange.mockReset()
  mockOnAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: mockUnsubscribe } }
  })
  window.localStorage.removeItem(FLAG)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  window.localStorage.removeItem(FLAG)
  runtime.native = false
})

describe('buildRedirectUrl', () => {
  test('returns the production URL when served from localhost', async () => {
    const { buildRedirectUrl } = await loadAuth(false)
    expect(window.location.hostname).toBe('localhost')
    expect(buildRedirectUrl('/auth/callback', 'https://taroflash.app/auth/callback')).toBe(
      'https://taroflash.app/auth/callback'
    )
  })
})

describe('consumeOAuthPopupFlag', () => {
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

      expect(await runOAuthFlow(start, 'signed-in')).toBe('completed')
      expect(start).toHaveBeenCalledTimes(1)
      expect(start).toHaveBeenCalledWith({ redirectTo: WEB_REDIRECT })
      expect(open).not.toHaveBeenCalled()
      expect(window.localStorage.getItem(FLAG)).toBe(null)
    })

    test('a narrow window redirects the whole page', async () => {
      setViewport({ coarse: false, width: 500 })
      const { runOAuthFlow } = await loadAuth(false)
      const start = startReturning(PROVIDER_URL)

      expect(await runOAuthFlow(start, 'popup-closed')).toBe('completed')
      expect(start).toHaveBeenCalledWith({ redirectTo: WEB_REDIRECT })
      expect(open).not.toHaveBeenCalled()
    })

    test('clears a flag left by an abandoned popup', async () => {
      setViewport({ coarse: true, width: 1024 })
      window.localStorage.setItem(FLAG, '1')
      const { runOAuthFlow } = await loadAuth(false)

      await runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in')

      expect(window.localStorage.getItem(FLAG)).toBe(null)
    })

    test('rejects with the start error', async () => {
      setViewport({ coarse: true, width: 1024 })
      const { runOAuthFlow } = await loadAuth(false)
      const failure = new Error('provider disabled')

      await expect(runOAuthFlow(startReturning(null, failure), 'signed-in')).rejects.toBe(failure)
    })
  })

  describe('popup', () => {
    test('opens a centred popup at the provider URL and sets the flag', async () => {
      const { runOAuthFlow } = await loadAuth(false)
      const start = startReturning(PROVIDER_URL)

      const flow = runOAuthFlow(start, 'signed-in')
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

      mockOnAuthStateChange.mock.calls[0][0]('SIGNED_IN', { user: { id: 'member-1' } })
      expect(await flow).toBe('completed')
    })

    test('signed-in waits for a SIGNED_IN event with a session', async () => {
      const { runOAuthFlow } = await loadAuth(false)

      const flow = runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in')
      await vi.waitFor(() => expect(mockOnAuthStateChange).toHaveBeenCalledTimes(1))
      const onChange = mockOnAuthStateChange.mock.calls[0][0]

      onChange('TOKEN_REFRESHED', { user: { id: 'member-1' } })
      onChange('SIGNED_IN', null)
      expect(await settledState(flow)).toBe('pending')
      expect(mockUnsubscribe).not.toHaveBeenCalled()

      onChange('SIGNED_IN', { user: { id: 'member-1' } })
      expect(await flow).toBe('completed')
      expect(mockUnsubscribe).toHaveBeenCalledTimes(1)
    })

    test('signed-in times out after five minutes', async () => {
      vi.useFakeTimers()
      const { runOAuthFlow } = await loadAuth(false)

      const flow = runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in')
      const outcome = flow.catch((error) => error)
      await flushMicrotasks()
      expect(mockOnAuthStateChange).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(5 * 60 * 1000 - 1)
      expect(await settledState(flow)).toBe('pending')
      vi.advanceTimersByTime(1)

      expect((await outcome).message).toBe('OAuth timed out')
      expect(mockUnsubscribe).toHaveBeenCalledTimes(1)
    })

    test('popup-closed completes once the popup closes', async () => {
      vi.useFakeTimers()
      const { runOAuthFlow } = await loadAuth(false)

      const flow = runOAuthFlow(startReturning(PROVIDER_URL), 'popup-closed')
      await flushMicrotasks()
      expect(open).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(1500)
      expect(await settledState(flow)).toBe('pending')

      popup.closed = true
      vi.advanceTimersByTime(500)

      expect(await flow).toBe('completed')
      expect(mockOnAuthStateChange).not.toHaveBeenCalled()
      expect(vi.getTimerCount()).toBe(0)
    })

    test('popup-closed times out after five minutes', async () => {
      vi.useFakeTimers()
      const { runOAuthFlow } = await loadAuth(false)

      const flow = runOAuthFlow(startReturning(PROVIDER_URL), 'popup-closed')
      const outcome = flow.catch((error) => error)
      await flushMicrotasks()
      expect(open).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(5 * 60 * 1000)

      expect((await outcome).message).toBe('OAuth timed out')
      expect(vi.getTimerCount()).toBe(0)
    })

    test('falls back to a full redirect when the popup is blocked', async () => {
      open.mockImplementation(() => null)
      const { runOAuthFlow } = await loadAuth(false)

      expect(await runOAuthFlow(startReturning('#oauth-fallback'), 'signed-in')).toBe('completed')
      expect(window.location.hash).toBe('#oauth-fallback')
      expect(window.localStorage.getItem(FLAG)).toBe(null)
      expect(mockOnAuthStateChange).not.toHaveBeenCalled()
    })

    test('falls back to a full redirect when the popup closes at once', async () => {
      popup.closed = true
      const { runOAuthFlow } = await loadAuth(false)

      expect(await runOAuthFlow(startReturning('#oauth-closed'), 'popup-closed')).toBe('completed')
      expect(window.location.hash).toBe('#oauth-closed')
      expect(window.localStorage.getItem(FLAG)).toBe(null)
    })

    test('rejects with the start error', async () => {
      const { runOAuthFlow } = await loadAuth(false)
      const failure = new Error('provider disabled')

      await expect(runOAuthFlow(startReturning(PROVIDER_URL, failure), 'signed-in')).rejects.toBe(
        failure
      )
      expect(open).not.toHaveBeenCalled()
    })

    test('rejects when no URL is returned', async () => {
      const { runOAuthFlow } = await loadAuth(false)

      await expect(runOAuthFlow(startReturning(null), 'signed-in')).rejects.toThrow(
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
    mockSetSession.mockResolvedValue({ data: {}, error: null })
  })

  test('opens the sign-in sheet and sets the session from the callback tokens', async () => {
    mockAuthenticate.mockResolvedValue({
      url: `${CALLBACK}#access_token=access-1&refresh_token=refresh-1&token_type=bearer`
    })
    const { runOAuthFlow } = await loadAuth(true)
    const start = startReturning(PROVIDER_URL)

    expect(await runOAuthFlow(start, 'signed-in')).toBe('completed')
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

    expect(await runOAuthFlow(startReturning(PROVIDER_URL), 'popup-closed')).toBe('completed')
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

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in')).rejects.toThrow(
      'Access denied'
    )
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('rejects when the callback has no refresh token', async () => {
    mockAuthenticate.mockResolvedValue({ url: `${CALLBACK}#access_token=access-1` })
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in')).rejects.toThrow(
      'No session returned'
    )
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('rejects when the callback has no tokens at all', async () => {
    mockAuthenticate.mockResolvedValue({ url: CALLBACK })
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in')).rejects.toThrow(
      'No session returned'
    )
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('rejects with the setSession error', async () => {
    const failure = new Error('invalid refresh token')
    mockSetSession.mockResolvedValue({ data: {}, error: failure })
    mockAuthenticate.mockResolvedValue({
      url: `${CALLBACK}#access_token=access-1&refresh_token=refresh-1`
    })
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in')).rejects.toBe(failure)
  })

  test('resolves cancelled when the member cancels the sheet', async () => {
    mockAuthenticate.mockResolvedValue({ url: null })
    const { runOAuthFlow } = await loadAuth(true)

    expect(await runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in')).toBe('cancelled')
    expect(mockSetSession).not.toHaveBeenCalled()
  })

  test('resolves cancelled when the sheet returns no url field', async () => {
    mockAuthenticate.mockResolvedValue({})
    const { runOAuthFlow } = await loadAuth(true)

    expect(await runOAuthFlow(startReturning(PROVIDER_URL), 'signed-in')).toBe('cancelled')
  })

  test('rejects with the start error before opening the sheet', async () => {
    const failure = new Error('provider disabled')
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(null, failure), 'signed-in')).rejects.toBe(failure)
    expect(mockAuthenticate).not.toHaveBeenCalled()
  })

  test('rejects when no URL is returned', async () => {
    const { runOAuthFlow } = await loadAuth(true)

    await expect(runOAuthFlow(startReturning(null), 'signed-in')).rejects.toThrow('No URL returned')
    expect(mockAuthenticate).not.toHaveBeenCalled()
  })
})
