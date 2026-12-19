import { computed, shallowRef, type Plugin, type ShallowRef } from 'vue'
import type { DeviceWrites } from '@/data/device-writes'
import { bootDeviceDatabase, type DeviceDatabaseOutcome } from '@/sync'
import logger from '@/utils/logger'
import { DEVICE_DATABASE, useDeviceDatabaseHandle, type DeviceDatabaseState } from './device-engine'

type BootDeviceDatabase = (writes: DeviceWrites) => Promise<DeviceDatabaseOutcome<DeviceWrites>>

type DeviceDatabaseOptions = {
  writes: DeviceWrites
  boot?: BootDeviceDatabase
}

function settledState(outcome: DeviceDatabaseOutcome<DeviceWrites>): DeviceDatabaseState {
  if (outcome.status === 'ready') return outcome

  return { status: outcome.status, engine: null }
}

async function settle(state: ShallowRef<DeviceDatabaseState>, options: DeviceDatabaseOptions) {
  const boot: BootDeviceDatabase = options.boot ?? bootDeviceDatabase
  const outcome = await boot(options.writes)

  if (outcome.status === 'failed') logger.error('Device database failed to open', outcome.error)

  state.value = settledState(outcome)

  return outcome.status
}

export function deviceDatabasePlugin(options: DeviceDatabaseOptions): Plugin {
  const state = shallowRef<DeviceDatabaseState>({ status: 'opening', engine: null })

  return {
    install(app) {
      const settled = settle(state, options)

      app.provide(DEVICE_DATABASE, { state, settled })
    }
  }
}

export function useDeviceDatabase() {
  const { state, settled } = useDeviceDatabaseHandle()

  const status = computed(() => state.value.status)

  return { status, settled }
}
