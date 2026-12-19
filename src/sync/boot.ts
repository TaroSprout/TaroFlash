import {
  DatabaseBusyError,
  DatabaseNewerThanAppError,
  openDatabase,
  type Database
} from '@/platform/database'
import { createChanges, type Changes } from './changes'
import { changeUpgrades } from './upgrades'
import type { Write } from './write'

export type DeviceDatabaseStatus = 'opening' | 'ready' | 'busy' | 'newer' | 'failed'

export type DeviceDatabaseOutcome =
  | { status: 'ready'; db: Database; changes: Changes }
  | { status: 'busy' | 'newer' | 'failed'; error: unknown }

type OpenDatabase = typeof openDatabase

export const DEVICE_DATABASE_NAME = 'device'

function failureStatus(error: unknown) {
  if (error instanceof DatabaseBusyError) return 'busy'
  if (error instanceof DatabaseNewerThanAppError) return 'newer'

  return 'failed'
}

export async function bootDeviceDatabase(
  writes: readonly Write<unknown>[],
  open: OpenDatabase = openDatabase
): Promise<DeviceDatabaseOutcome> {
  try {
    const db = await open(DEVICE_DATABASE_NAME, changeUpgrades)
    const changes = createChanges(db, writes)

    return { status: 'ready', db, changes }
  } catch (error) {
    return { status: failureStatus(error), error }
  }
}
