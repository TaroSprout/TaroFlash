import { beforeEach, describe, expect, test, vi } from 'vite-plus/test'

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

let fresh = 0

async function load(native) {
  platform.native = native
  return import(/* @vite-ignore */ `/src/platform/refresh.ts?fresh=${++fresh}`)
}

beforeEach(() => {
  listeners.refresh = undefined
  Refresh.setRefreshable.mockClear()
  Refresh.endRefreshing.mockClear()
  Refresh.addListener.mockClear()
  registerPlugin.mockClear()
})

describe('refresh on the web', () => {
  test('setRefreshable and onRefresh do nothing', async () => {
    const { setRefreshable, onRefresh } = await load(false)
    const handler = vi.fn(() => Promise.resolve())

    onRefresh(handler)
    setRefreshable(true)
    setRefreshable(false)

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
})
