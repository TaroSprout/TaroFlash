import type { InjectionKey, ShallowRef } from 'vue'
import type { DeviceWrites } from '@/data/device-writes'
import type { DeviceDatabaseStatus, DeviceEngine, ReadPort, WritePort } from '@/sync'
import { injectRequired } from './inject-required'

export type DeviceDatabaseState = {
  status: DeviceDatabaseStatus
  engine: DeviceEngine<DeviceWrites> | null
}

export type DeviceDatabaseHandle = {
  state: ShallowRef<DeviceDatabaseState>
  settled: Promise<DeviceDatabaseStatus>
}

export const DEVICE_DATABASE: InjectionKey<DeviceDatabaseHandle> = Symbol('device-database')

export class DeviceDatabaseUnavailableError extends Error {
  constructor(readonly status: DeviceDatabaseStatus) {
    super(`device database is not ready: ${status}`)
    this.name = 'DeviceDatabaseUnavailableError'
  }
}

export function useDeviceDatabaseHandle(): DeviceDatabaseHandle {
  return injectRequired(DEVICE_DATABASE, 'the device database needs deviceDatabasePlugin')
}

export function useWritePort(): () => Promise<WritePort<DeviceWrites>> {
  const { state, settled } = useDeviceDatabaseHandle()

  return async () => {
    const status = await settled
    const engine = state.value.engine

    if (status !== 'ready' || !engine) throw new DeviceDatabaseUnavailableError(status)

    return engine.writes
  }
}

export async function useReadPort(): Promise<ReadPort | null> {
  const { state, settled } = useDeviceDatabaseHandle()

  await settled

  return state.value.engine?.reads ?? null
}
