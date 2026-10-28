import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'

const { listeners, Refresh, registerPlugin, platform } = vi.hoisted(() => {
  const listeners = { refresh: undefined }
  const Refresh = {
    setRefreshable: vi.fn(() => Promise.resolve()),
    endRefreshing: vi.fn(() => Promise.resolve()),
    addListener: vi.fn((event, fn) => {
      if (event === 'refresh') listeners.refresh = fn
      return Promise.resolve({ remove: vi.fn() })
    })
  }

  return { listeners, Refresh, registerPlugin: vi.fn(() => Refresh), platform: { native: false } }
})

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => platform.native },
  registerPlugin
}))

async function load(native) {
  platform.native = native
  vi.resetModules()
  return import('@/platform/refresh')
}

beforeEach(() => {
  listeners.refresh = undefined
  Refresh.setRefreshable.mockReset().mockImplementation(() => Promise.resolve())
  Refresh.endRefreshing.mockReset().mockImplementation(() => Promise.resolve())
  Refresh.addListener.mockReset().mockImplementation((event, fn) => {
    if (event === 'refresh') listeners.refresh = fn
    return Promise.resolve({ remove: vi.fn() })
  })
  registerPlugin.mockClear()
})

describe('refresh on the web', () => {
  test('setRefreshable and onRefresh do nothing', async () => {
    const { setRefreshable, onRefresh } = await load(false)
    const handler = vi.fn(() => Promise.resolve())

    const stop = onRefresh(handler)
    setRefreshable(true)
    setRefreshable(false)
    stop()

    expect(registerPlugin).not.toHaveBeenCalled()
    expect(Refresh.setRefreshable).not.toHaveBeenCalled()
    expect(Refresh.addListener).not.toHaveBeenCalled()
    expect(handler).not.toHaveBeenCalled()
  })
})

describe('refresh in the app', () => {
  test('setRefreshable passes on to the Refresh plugin', async () => {
    const { setRefreshable } = await load(true)

    setRefreshable(true)
    setRefreshable(false)

    expect(registerPlugin.mock.calls).toEqual([['Refresh']])
    expect(Refresh.setRefreshable.mock.calls).toEqual([[{ on: true }], [{ on: false }]])
  })

  test('listens for refresh only once across calls', async () => {
    const { setRefreshable } = await load(true)

    setRefreshable(true)
    setRefreshable(false)
    setRefreshable(true)

    expect(Refresh.addListener).toHaveBeenCalledTimes(1)
    expect(Refresh.addListener.mock.calls[0][0]).toBe('refresh')
  })

  test('a refresh event runs the handler and then ends refreshing', async () => {
    const { setRefreshable, onRefresh } = await load(true)
    const order = []
    let finish
    const handler = vi.fn(
      () =>
        new Promise((resolve) => {
          order.push('handler')
          finish = resolve
        })
    )
    Refresh.endRefreshing.mockImplementation(() => {
      order.push('end')
      return Promise.resolve()
    })
    onRefresh(handler)
    setRefreshable(true)

    listeners.refresh()
    await vi.waitFor(() => expect(handler).toHaveBeenCalledTimes(1))
    expect(Refresh.endRefreshing).not.toHaveBeenCalled()

    finish()
    await vi.waitFor(() => expect(Refresh.endRefreshing).toHaveBeenCalledTimes(1))
    expect(order).toEqual(['handler', 'end'])
  })

  test('ends refreshing even when the handler rejects', async () => {
    const { setRefreshable, onRefresh } = await load(true)
    const handler = vi.fn(() => Promise.reject(new Error('offline')))
    onRefresh(handler)
    setRefreshable(true)

    listeners.refresh()

    await vi.waitFor(() => expect(Refresh.endRefreshing).toHaveBeenCalledTimes(1))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  test('runs the latest handler registered', async () => {
    const { setRefreshable, onRefresh } = await load(true)
    const first = vi.fn(() => Promise.resolve())
    const second = vi.fn(() => Promise.resolve())
    onRefresh(first)
    onRefresh(second)
    setRefreshable(true)

    listeners.refresh()

    await vi.waitFor(() => expect(Refresh.endRefreshing).toHaveBeenCalledTimes(1))
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  test('ends refreshing when no handler is registered', async () => {
    const { setRefreshable } = await load(true)
    setRefreshable(true)

    listeners.refresh()

    await vi.waitFor(() => expect(Refresh.endRefreshing).toHaveBeenCalledTimes(1))
  })

  test('a refresh after unregistering runs no handler but still ends refreshing', async () => {
    const { setRefreshable, onRefresh } = await load(true)
    const handler = vi.fn(() => Promise.resolve())
    const stop = onRefresh(handler)
    setRefreshable(true)

    stop()
    listeners.refresh()

    await vi.waitFor(() => expect(Refresh.endRefreshing).toHaveBeenCalledTimes(1))
    expect(handler).not.toHaveBeenCalled()
  })

  test('a stale unregister leaves a newer handler in place', async () => {
    const { setRefreshable, onRefresh } = await load(true)
    const first = vi.fn(() => Promise.resolve())
    const second = vi.fn(() => Promise.resolve())
    const stopFirst = onRefresh(first)
    onRefresh(second)
    setRefreshable(true)

    stopFirst()
    listeners.refresh()

    await vi.waitFor(() => expect(Refresh.endRefreshing).toHaveBeenCalledTimes(1))
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  describe('when the plugin rejects', () => {
    const originals = { ...Refresh }
    let unhandled

    function onUnhandled(reason) {
      unhandled.push(reason)
    }

    // A vi.fn handles the promises it returns (to track settled results), which would hide an unhandled rejection, so stand in a plain function.
    function rejecting(message, fallback) {
      const calls = []
      const fn = (...args) => {
        calls.push(args)
        if (calls.length === 1 || !fallback) return Promise.reject(new Error(message))
        return fallback(...args)
      }
      fn.calls = calls
      return fn
    }

    beforeEach(() => {
      unhandled = []
      process.on('unhandledRejection', onUnhandled)
    })

    afterEach(() => {
      process.off('unhandledRejection', onUnhandled)
      Object.assign(Refresh, originals)
    })

    async function settle() {
      await new Promise((resolve) => setTimeout(resolve, 0))
    }

    test('a failed setRefreshable is swallowed', async () => {
      const { setRefreshable } = await load(true)
      Refresh.setRefreshable = rejecting('no plugin')

      setRefreshable(true)
      await settle()

      expect(Refresh.setRefreshable.calls).toEqual([[{ on: true }]])
      expect(unhandled).toEqual([])
    })

    test('a failed addListener is swallowed and retried on the next call', async () => {
      const { setRefreshable } = await load(true)
      Refresh.addListener = rejecting('no plugin', originals.addListener)

      setRefreshable(true)
      await settle()
      setRefreshable(false)
      await settle()

      expect(Refresh.addListener.calls.length).toBe(2)
      expect(unhandled).toEqual([])
    })

    test('a failed endRefreshing is swallowed after the handler runs', async () => {
      const { setRefreshable, onRefresh } = await load(true)
      Refresh.endRefreshing = rejecting('bridge gone')
      const handler = vi.fn(() => Promise.resolve())
      onRefresh(handler)
      setRefreshable(true)

      listeners.refresh()
      await settle()

      expect(handler).toHaveBeenCalledOnce()
      expect(Refresh.endRefreshing.calls.length).toBe(1)
      expect(unhandled).toEqual([])
    })
  })
})
