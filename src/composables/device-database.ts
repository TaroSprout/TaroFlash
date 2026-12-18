import { computed, shallowRef, type InjectionKey, type Plugin, type ShallowRef } from 'vue'
import type { Database } from '@/platform/database'
import {
  bootDeviceDatabase,
  type Changes,
  type DeviceDatabaseOutcome,
  type DeviceDatabaseStatus
} from '@/sync'
import logger from '@/utils/logger'
import { injectRequired } from './inject-required'

type DeviceDatabaseState = {
  status: DeviceDatabaseStatus
  db: Database | null
  changes: Changes | null
}

type BootDeviceDatabase = typeof bootDeviceDatabase

type DeviceDatabaseHandle = {
  state: ShallowRef<DeviceDatabaseState>
  settled: Promise<DeviceDatabaseStatus>
}

const DEVICE_DATABASE: InjectionKey<DeviceDatabaseHandle> = Symbol('device-database')

function settledState(outcome: DeviceDatabaseOutcome): DeviceDatabaseState {
  if (outcome.status === 'ready') return outcome

  return { status: outcome.status, db: null, changes: null }
}

async function settle(state: ShallowRef<DeviceDatabaseState>, boot: BootDeviceDatabase) {
  const outcome = await boot()

  if (outcome.status === 'failed') logger.error('Device database failed to open', outcome.error)

  state.value = settledState(outcome)

  return outcome.status
}

export function deviceDatabasePlugin(boot: BootDeviceDatabase = bootDeviceDatabase): Plugin {
  const state = shallowRef<DeviceDatabaseState>({ status: 'opening', db: null, changes: null })

  return {
    install(app) {
      const settled = settle(state, boot)

      app.provide(DEVICE_DATABASE, { state, settled })
    }
  }
}

export function useDeviceDatabase() {
  const { state, settled } = injectRequired(
    DEVICE_DATABASE,
    'useDeviceDatabase needs deviceDatabasePlugin'
  )

  const status = computed(() => state.value.status)
  const db = computed(() => state.value.db)
  const changes = computed(() => state.value.changes)

  return { status, db, changes, settled }
}
