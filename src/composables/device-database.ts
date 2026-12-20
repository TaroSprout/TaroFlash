import { computed, shallowRef, type App, type Plugin, type ShallowRef } from 'vue'
import type { DeviceWrites } from '@/data/device-writes'
import {
  bootDeviceDatabase,
  type DeviceDatabaseOutcome,
  type DeviceDatabaseStatus,
  type DeviceKinds,
  type SyncSpec
} from '@/sync'
import logger from '@/utils/logger'
import { DEVICE_DATABASE, useDeviceDatabaseHandle, type DeviceDatabaseState } from './device-engine'

type BootDeviceDatabase = (
  kinds: DeviceKinds<DeviceWrites>
) => Promise<DeviceDatabaseOutcome<DeviceWrites>>

type DeviceDatabaseOptions = DeviceKinds<DeviceWrites> & {
  sync: () => SyncSpec
  boot?: BootDeviceDatabase
}

type SyncStart = {
  app: App
  state: ShallowRef<DeviceDatabaseState>
  settled: Promise<DeviceDatabaseStatus>
  sync: () => SyncSpec
}

function settledState(outcome: DeviceDatabaseOutcome<DeviceWrites>): DeviceDatabaseState {
  if (outcome.status === 'ready') return outcome

  return { status: outcome.status, engine: null }
}

async function settle(state: ShallowRef<DeviceDatabaseState>, options: DeviceDatabaseOptions) {
  const boot: BootDeviceDatabase = options.boot ?? bootDeviceDatabase
  const { writes, tables } = options
  const outcome = await boot({ writes, tables })

  if (outcome.status === 'failed') logger.error('Device database failed to open', outcome.error)

  state.value = settledState(outcome)

  return outcome.status
}

function startSyncWhenReady({ app, state, settled, sync }: SyncStart): void {
  let unmounted = false
  let stopSync = () => {}

  app.onUnmount(() => {
    unmounted = true
    stopSync()
  })

  void settled.then((status) => {
    const engine = state.value.engine

    if (unmounted || status !== 'ready' || !engine) return

    const spec = app.runWithContext(sync)
    stopSync = engine.startSync(spec)
  })
}

export function deviceDatabasePlugin(options: DeviceDatabaseOptions): Plugin {
  const state = shallowRef<DeviceDatabaseState>({ status: 'opening', engine: null })

  return {
    install(app) {
      const settled = settle(state, options)

      app.provide(DEVICE_DATABASE, { state, settled })

      startSyncWhenReady({ app, state, settled, sync: options.sync })
    }
  }
}

export function useDeviceDatabase() {
  const { state, settled } = useDeviceDatabaseHandle()

  const status = computed(() => state.value.status)

  return { status, settled }
}
