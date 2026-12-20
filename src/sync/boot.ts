import { DatabaseBusyError, DatabaseNewerThanAppError, openDatabase } from '@/platform/database'
import { createDeviceEngine, type DeviceEngine, type DeviceKinds } from './engine'
import { changeUpgrades } from './upgrades'
import type { WriteSet } from './write'

export type DeviceDatabaseStatus = 'opening' | 'ready' | 'busy' | 'newer' | 'failed'

export type DeviceDatabaseOutcome<W extends WriteSet = WriteSet> =
  | { status: 'ready'; engine: DeviceEngine<W> }
  | { status: 'busy' | 'newer' | 'failed'; error: unknown }

type OpenDatabase = typeof openDatabase

export const DEVICE_DATABASE_NAME = 'device'

function failureStatus(error: unknown) {
  if (error instanceof DatabaseBusyError) return 'busy'
  if (error instanceof DatabaseNewerThanAppError) return 'newer'

  return 'failed'
}

export async function bootDeviceDatabase<W extends WriteSet>(
  kinds: DeviceKinds<W>,
  open: OpenDatabase = openDatabase
): Promise<DeviceDatabaseOutcome<W>> {
  try {
    const upgrades = changeUpgrades()
    const db = await open(DEVICE_DATABASE_NAME, upgrades)
    const engine = createDeviceEngine(db, kinds)

    return { status: 'ready', engine }
  } catch (error) {
    return { status: failureStatus(error), error }
  }
}
