import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

const { loggerErrorMock } = vi.hoisted(() => ({ loggerErrorMock: vi.fn() }))

vi.mock('@/utils/logger', () => ({ default: { error: loggerErrorMock } }))

import { deviceDatabasePlugin, useDeviceDatabase } from '@/composables/device-database'
import { defineWrite } from '@/sync'

function install(boot, writes) {
  const plugin = deviceDatabasePlugin({ boot, writes })
  const { result } = withSetup(useDeviceDatabase, { plugins: [plugin] })

  return result
}

describe('deviceDatabasePlugin', () => {
  beforeEach(() => loggerErrorMock.mockReset())

  test('reports opening until the boot settles', () => {
    const { status, db, changes } = install(() => new Promise(() => {}))

    expect(status.value).toBe('opening')
    expect(db.value).toBeNull()
    expect(changes.value).toBeNull()
  })

  test('exposes the database and changes once ready', async () => {
    const db = {}
    const changes = {}

    const device_database = install(() => Promise.resolve({ status: 'ready', db, changes }))
    await flushPromises()

    expect(device_database.status.value).toBe('ready')
    expect(device_database.db.value).toBe(db)
    expect(device_database.changes.value).toBe(changes)
  })

  test('reports busy without a database', async () => {
    const error = new Error('locked')

    const device_database = install(() => Promise.resolve({ status: 'busy', error }))
    await flushPromises()

    expect(device_database.status.value).toBe('busy')
    expect(device_database.db.value).toBeNull()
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

  test('finds the writes it was given', () => {
    const addNote = defineWrite('add_note', 1, async () => [])

    const { writes } = install(() => new Promise(() => {}), [addNote])

    expect(writes.find('add_note', 1)).toEqual({ status: 'found', write: addNote })
  })
})
