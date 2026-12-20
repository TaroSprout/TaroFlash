import { readonly, shallowRef, type InjectionKey, type Plugin } from 'vue'
import type { DeviceWrites } from '@/data/device-writes'
import {
  openDevice,
  type DeviceDatabaseStatus,
  type DeviceHandle,
  type DeviceKinds,
  type DeviceSpec,
  type SyncSpec
} from '@/sync'
import { injectRequired } from './inject-required'

type DeviceDatabaseOptions = DeviceKinds<DeviceWrites> & {
  sync: () => SyncSpec
  open?: (spec: DeviceSpec<DeviceWrites>) => DeviceHandle<DeviceWrites>
}

export const DEVICE_DATABASE: InjectionKey<DeviceHandle<DeviceWrites>> = Symbol('device-database')

export function deviceDatabasePlugin(options: DeviceDatabaseOptions): Plugin {
  const { writes, tables } = options
  const open = options.open ?? openDevice

  return {
    install(app) {
      const sync = app.runWithContext(options.sync)
      const handle = open({ writes, tables, sync })

      app.provide(DEVICE_DATABASE, handle)
      app.onUnmount(handle.close)
    }
  }
}

export function useDeviceHandle(): DeviceHandle<DeviceWrites> {
  return injectRequired(DEVICE_DATABASE, 'the device database needs deviceDatabasePlugin')
}

export function useDeviceDatabase() {
  const handle = useDeviceHandle()
  const initial = handle.status.now()
  const status = shallowRef<DeviceDatabaseStatus>(initial)
  const settled = handle.status.settled

  function land(terminal: DeviceDatabaseStatus) {
    status.value = terminal
  }

  void settled.then(land)

  return { status: readonly(status), settled }
}
