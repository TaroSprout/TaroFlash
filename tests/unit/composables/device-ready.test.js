import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { inject } from 'vue'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

import { deviceDatabasePlugin } from '@/composables/device-database'
import { startWhenDeviceReady } from '@/composables/device-ready'

const APP_VALUE = Symbol('app-value')

let sync
let stop
let start

function install(outcome) {
  const boot = () => Promise.resolve(outcome)
  const plugins = [deviceDatabasePlugin({ writes: {}, boot }), startWhenDeviceReady(start)]

  return withSetup(() => {}, { plugins, provide: [[APP_VALUE, 'provided']] })
}

function ready() {
  return { status: 'ready', engine: { writes: {}, reads: {}, sync } }
}

beforeEach(() => {
  sync = { name: 'sync' }
  stop = vi.fn()
  start = vi.fn(() => stop)
})

describe('startWhenDeviceReady', () => {
  test('a ready database starts the engine once with its sync port', async () => {
    install(ready())
    await flushPromises()

    expect(start).toHaveBeenCalledOnce()
    expect(start).toHaveBeenCalledWith(sync)
  })

  test('the engine starts inside the app context', async () => {
    let injected
    start.mockImplementation(() => {
      injected = inject(APP_VALUE)
      return stop
    })

    install(ready())
    await flushPromises()

    expect(injected).toBe('provided')
  })

  test.each(['busy', 'newer', 'failed'])('a %s boot starts no engine', async (status) => {
    install({ status, error: new Error(status) })
    await flushPromises()

    expect(start).not.toHaveBeenCalled()
  })

  test('unmounting the app stops a started engine', async () => {
    const { unmount } = install(ready())
    await flushPromises()

    unmount()

    expect(stop).toHaveBeenCalledOnce()
  })

  test('unmounting before the database is ready starts no engine', async () => {
    const { unmount } = install(ready())

    unmount()
    await flushPromises()

    expect(start).not.toHaveBeenCalled()
  })
})
