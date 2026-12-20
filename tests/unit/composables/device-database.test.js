import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { inject } from 'vue'
import { withSetup } from '@tests/helpers/mount-composable'

const { loggerErrorMock } = vi.hoisted(() => ({ loggerErrorMock: vi.fn() }))

vi.mock('@/utils/logger', () => ({ default: { error: loggerErrorMock } }))

import { deviceDatabasePlugin, useDeviceDatabase } from '@/composables/device-database'
import { NO_TABLE_CHANGES } from '@/sync'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { idleSync } from '@tests/helpers/fake-sync.js'

const APP_VALUE = Symbol('app-value')

function install(boot, writes = {}) {
  const plugin = deviceDatabasePlugin({ boot, writes, tables: [], sync: idleSync })
  const { result } = withSetup(useDeviceDatabase, { plugins: [plugin] })

  return result
}

function readyEngine() {
  return { writes: {}, reads: {}, startSync: vi.fn(() => vi.fn()) }
}

function installSync(outcome, sync) {
  const boot = () => Promise.resolve(outcome)
  const plugin = deviceDatabasePlugin({ boot, writes: {}, tables: [], sync })

  return withSetup(() => {}, { plugins: [plugin], provide: [[APP_VALUE, 'provided']] })
}

describe('deviceDatabasePlugin', () => {
  beforeEach(() => loggerErrorMock.mockReset())

  test('reports opening until the boot settles', () => {
    const { status } = install(() => new Promise(() => {}))

    expect(status.value).toBe('opening')
  })

  test('hands out only the status and the settled promise, never the engine', async () => {
    const engine = readyEngine()

    const device_database = install(() => Promise.resolve({ status: 'ready', engine }))
    await flushPromises()

    expect(Object.keys(device_database).sort()).toEqual(['settled', 'status'])
    expect(device_database.status.value).toBe('ready')
  })

  test('reports busy without a database', async () => {
    const error = new Error('locked')

    const device_database = install(() => Promise.resolve({ status: 'busy', error }))
    await flushPromises()

    expect(device_database.status.value).toBe('busy')
    expect(loggerErrorMock).not.toHaveBeenCalled()
  })

  test('settles with the boot status', async () => {
    const device_database = install(() => Promise.resolve({ status: 'newer', error: null }))

    expect(await device_database.settled).toBe('newer')
  })

  test('logs a failed boot', async () => {
    const error = new Error('boom')

    const device_database = install(() => Promise.resolve({ status: 'failed', error }))
    await flushPromises()

    expect(device_database.status.value).toBe('failed')
    expect(loggerErrorMock).toHaveBeenCalledWith(expect.any(String), error)
  })

  test('boots with the writes and tables it was given', () => {
    const addNote = passThroughWrite('add_note', 1, async () => NO_TABLE_CHANGES)
    const boot = vi.fn(() => new Promise(() => {}))

    install(boot, { addNote })

    expect(boot).toHaveBeenCalledWith({ writes: { addNote }, tables: [] })
  })
})

describe('starting sync', () => {
  test('a ready engine starts sync once with the spec built inside the app context', async () => {
    const engine = readyEngine()
    const spec = idleSync()
    let injected
    const sync = vi.fn(() => {
      injected = inject(APP_VALUE)
      return spec
    })

    installSync({ status: 'ready', engine }, sync)
    await flushPromises()

    expect(engine.startSync).toHaveBeenCalledOnce()
    expect(engine.startSync).toHaveBeenCalledWith(spec)
    expect(injected).toBe('provided')
  })

  test('unmounting the app stops a started sync', async () => {
    const engine = readyEngine()
    const stop = vi.fn()
    engine.startSync.mockReturnValue(stop)
    const { unmount } = installSync({ status: 'ready', engine }, idleSync)
    await flushPromises()

    unmount()

    expect(stop).toHaveBeenCalledOnce()
  })

  test('unmounting before the database is ready starts no sync', async () => {
    const engine = readyEngine()
    const sync = vi.fn(idleSync)
    const { unmount } = installSync({ status: 'ready', engine }, sync)

    unmount()
    await flushPromises()

    expect(sync).not.toHaveBeenCalled()
    expect(engine.startSync).not.toHaveBeenCalled()
  })

  test.each(['busy', 'newer', 'failed'])('a %s boot starts no sync', async (status) => {
    const sync = vi.fn(idleSync)

    installSync({ status, error: new Error(status) }, sync)
    await flushPromises()

    expect(sync).not.toHaveBeenCalled()
  })
})
