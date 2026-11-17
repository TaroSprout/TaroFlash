import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'

const plugin = vi.hoisted(() => ({
  addListener: vi.fn(),
  getSnapshot: vi.fn(),
  didPaint: vi.fn(),
  registerPlugin: vi.fn()
}))

vi.mock('@capacitor/core', () => ({
  registerPlugin: plugin.registerPlugin
}))

let listenToLayoutPlugin
let getSnapshot
let didPaint
let onRejection

beforeEach(async () => {
  plugin.addListener.mockReset()
  plugin.getSnapshot.mockReset()
  plugin.didPaint.mockReset()
  plugin.registerPlugin.mockReset()
  plugin.didPaint.mockResolvedValue(undefined)
  plugin.registerPlugin.mockReturnValue({
    addListener: plugin.addListener,
    getSnapshot: plugin.getSnapshot,
    didPaint: plugin.didPaint
  })
  vi.resetModules()
  ;({ listenToLayoutPlugin, getSnapshot, didPaint } = await import('@/platform/layout'))
})

afterEach(() => {
  if (onRejection) process.off('unhandledRejection', onRejection)
  onRejection = undefined
})

describe('listenToLayoutPlugin', () => {
  test('registers the LayoutContext plugin once across calls', () => {
    plugin.addListener.mockResolvedValue({ remove: vi.fn() })

    listenToLayoutPlugin(vi.fn())
    listenToLayoutPlugin(vi.fn())
    getSnapshot()
    didPaint({ revision: 1 })

    expect(plugin.registerPlugin).toHaveBeenCalledTimes(1)
    expect(plugin.registerPlugin).toHaveBeenCalledWith('LayoutContext')
  })

  test('subscribes the listener to the layout event', () => {
    plugin.addListener.mockResolvedValue({ remove: vi.fn() })
    const listener = vi.fn()

    listenToLayoutPlugin(listener)

    expect(plugin.addListener).toHaveBeenCalledWith('layout', listener)
  })

  test('the returned function removes the registered listener', async () => {
    const remove = vi.fn()
    plugin.addListener.mockResolvedValue({ remove })

    listenToLayoutPlugin(vi.fn())()
    await flushPromises()

    expect(remove).toHaveBeenCalledTimes(1)
  })

  test('a failed registration does not reject when unlistening', async () => {
    plugin.addListener.mockRejectedValue(new Error('no plugin'))
    const unlisten = listenToLayoutPlugin(vi.fn())

    onRejection = vi.fn()
    process.on('unhandledRejection', onRejection)

    unlisten()
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(onRejection).not.toHaveBeenCalled()
  })
})

describe('getSnapshot', () => {
  test('resolves with what the plugin returns', async () => {
    const snapshot = { revision: 3, snapshot: { width: 390 } }
    plugin.getSnapshot.mockResolvedValue(snapshot)

    await expect(getSnapshot()).resolves.toBe(snapshot)
  })

  test.each([
    ['undefined', undefined],
    ['null', null],
    ['an empty object', {}],
    ['a result with no revision', { snapshot: { width: 390 } }],
    ['a non-numeric revision', { revision: '3', snapshot: { width: 390 } }]
  ])('resolves null for %s', async (_label, result) => {
    plugin.getSnapshot.mockResolvedValue(result)

    await expect(getSnapshot()).resolves.toBeNull()
  })

  test('a revision of 0 is a valid snapshot', async () => {
    const snapshot = { revision: 0, snapshot: { width: 390 } }
    plugin.getSnapshot.mockResolvedValue(snapshot)

    await expect(getSnapshot()).resolves.toBe(snapshot)
  })

  test('rejects when the plugin rejects', async () => {
    plugin.getSnapshot.mockRejectedValue(new Error('no plugin'))

    await expect(getSnapshot()).rejects.toThrow('no plugin')
  })
})

describe('didPaint', () => {
  test('sends the revision to the plugin', () => {
    didPaint({ revision: 7 })

    expect(plugin.didPaint).toHaveBeenCalledWith({ revision: 7 })
  })

  test('a failed call does not reject', async () => {
    plugin.registerPlugin.mockReturnValue({
      addListener: plugin.addListener,
      getSnapshot: plugin.getSnapshot,
      didPaint: () => Promise.reject(new Error('no plugin'))
    })
    onRejection = vi.fn()
    process.on('unhandledRejection', onRejection)

    didPaint({ revision: 7 })
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(onRejection).not.toHaveBeenCalled()
  })
})
