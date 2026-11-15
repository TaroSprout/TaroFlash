import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'

const plugin = vi.hoisted(() => ({ addListener: vi.fn(), registerPlugin: vi.fn() }))

vi.mock('@capacitor/core', () => ({
  registerPlugin: plugin.registerPlugin
}))

let listenToLayoutPlugin
let onRejection

beforeEach(async () => {
  plugin.addListener.mockReset()
  plugin.registerPlugin.mockReset()
  plugin.registerPlugin.mockReturnValue({ addListener: plugin.addListener })
  vi.resetModules()
  ;({ listenToLayoutPlugin } = await import('@/platform/layout'))
})

afterEach(() => {
  if (onRejection) window.removeEventListener('unhandledrejection', onRejection)
  onRejection = undefined
})

describe('listenToLayoutPlugin', () => {
  test('registers the LayoutContext plugin once across listeners', () => {
    plugin.addListener.mockResolvedValue({ remove: vi.fn() })

    listenToLayoutPlugin('measure', vi.fn())
    listenToLayoutPlugin('rotate', vi.fn())

    expect(plugin.registerPlugin).toHaveBeenCalledTimes(1)
    expect(plugin.registerPlugin).toHaveBeenCalledWith('LayoutContext')
  })

  test('forwards the event and listener to the plugin', () => {
    plugin.addListener.mockResolvedValue({ remove: vi.fn() })
    const listener = vi.fn()

    listenToLayoutPlugin('rotate', listener)

    expect(plugin.addListener).toHaveBeenCalledWith('rotate', listener)
  })

  test('the returned function removes the registered listener', async () => {
    const remove = vi.fn()
    plugin.addListener.mockResolvedValue({ remove })

    listenToLayoutPlugin('measure', vi.fn())()
    await flushPromises()

    expect(remove).toHaveBeenCalledTimes(1)
  })

  test('a failed registration does not reject when unlistening', async () => {
    plugin.addListener.mockRejectedValue(new Error('no plugin'))
    const unlisten = listenToLayoutPlugin('measure', vi.fn())

    onRejection = vi.fn()
    window.addEventListener('unhandledrejection', onRejection)

    unlisten()
    await flushPromises()

    expect(onRejection).not.toHaveBeenCalled()
  })
})
