import { describe, test, expect, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { inject } from 'vue'
import { withSetup } from '@tests/helpers/mount-composable'
import {
  deviceDatabasePlugin,
  useDeviceDatabase,
  useDeviceHandle
} from '@/composables/device-database'
import { NO_TABLE_CHANGES } from '@/sync'
import { fakeDevice } from '@tests/helpers/fake-device.js'
import { idleSync } from '@tests/helpers/fake-sync.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'

const APP_VALUE = Symbol('app-value')

const appValue = {
  install(app) {
    app.provide(APP_VALUE, 'provided')
  }
}

function install(composable, { device = fakeDevice(), writes = {}, sync = idleSync } = {}) {
  const open = vi.fn(() => device)
  const plugin = deviceDatabasePlugin({ open, writes, tables: [], sync })
  const mounted = withSetup(composable, { plugins: [appValue, plugin] })

  return { ...mounted, open, device }
}

describe('deviceDatabasePlugin', () => {
  test('provides the handle it opened', () => {
    const { result, device } = install(useDeviceHandle)

    expect(result).toBe(device)
  })

  test('opens with the writes, the tables and the sync spec', () => {
    const addNote = passThroughWrite('add_note', 1, async () => NO_TABLE_CHANGES)
    const spec = idleSync()

    const { open } = install(() => {}, { writes: { addNote }, sync: () => spec })

    expect(open).toHaveBeenCalledOnce()
    expect(open).toHaveBeenCalledWith({
      writes: { addNote },
      tables: [],
      sync: expect.any(Function)
    })
    expect(open.mock.calls[0][0].sync()).toBe(spec)
  })

  test('leaves the sync spec unbuilt while installing', () => {
    const sync = vi.fn(idleSync)

    install(() => {}, { sync })

    expect(sync).not.toHaveBeenCalled()
  })

  test('builds the sync spec inside the app context', () => {
    let injected
    const sync = vi.fn(() => {
      injected = inject(APP_VALUE)
      return idleSync()
    })

    const { open } = install(() => {}, { sync })
    open.mock.calls[0][0].sync()

    expect(injected).toBe('provided')
  })

  test('unmounting the app closes the handle', () => {
    const { unmount, device } = install(() => {})

    unmount()

    expect(device.close).toHaveBeenCalledOnce()
  })
})

describe('useDeviceDatabase', () => {
  test('reports opening until the database settles', () => {
    const device = fakeDevice({ status: 'opening' })

    const { result } = install(useDeviceDatabase, { device })

    expect(result.status.value).toBe('opening')
  })

  test.each(['ready', 'busy', 'newer', 'failed'])('moves to %s once settled', async (status) => {
    const device = fakeDevice({ status })

    const { result } = install(useDeviceDatabase, { device })
    await flushPromises()

    expect(result.status.value).toBe(status)
    expect(await result.settled).toBe(status)
  })

  test('hands out only the status and the settled promise', () => {
    const { result } = install(useDeviceDatabase)

    expect(Object.keys(result).sort()).toEqual(['settled', 'status'])
  })
})
