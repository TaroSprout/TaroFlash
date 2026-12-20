import { createDatabase } from './database'
import type { Database, Upgrade } from './types'
import { upgradeDatabase } from './upgrade'
import { workerConnection } from './web-client'

export type { Database, Executor, Row, SqlValue, Upgrade } from './types'
export { DanglingForeignKeyError, DatabaseBusyError, DatabaseNewerThanAppError } from './errors'
export {
  driverError,
  recordedQueries,
  typedQueries,
  type StatementWrite,
  type TypedQueries
} from './typed'
export { upgradesFromFiles } from './upgrade-files'
export { readOnly } from './read-only'

async function startWorker(name: string) {
  const { default: DatabaseWorker } = await import('./worker.ts?worker')
  const worker = new DatabaseWorker()
  const connection = workerConnection(worker, name)

  try {
    await connection.open()
  } catch (error) {
    worker.terminate()
    throw error
  }

  return connection
}

async function upgradeOrClose(db: Database, upgrades: Upgrade[]) {
  try {
    await upgradeDatabase(db, upgrades)
  } catch (error) {
    await db.close().catch(() => undefined)
    throw error
  }
}

export async function openDatabase(name: string, upgrades: Upgrade[]): Promise<Database> {
  const connection = await startWorker(name)
  const db = createDatabase(connection)

  await upgradeOrClose(db, upgrades)

  return db
}
