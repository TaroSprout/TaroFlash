import { createDatabase } from './database'
import type { Database } from './types'
import { workerConnection } from './web-client'
import DatabaseWorker from './worker.ts?worker'

export type { Database, Executor, Row, SqlValue } from './types'
export { DatabaseBusyError } from './errors'

export async function openDatabase(name: string): Promise<Database> {
  const worker = new DatabaseWorker()
  const connection = workerConnection(worker, name)

  try {
    await connection.open()
  } catch (error) {
    worker.terminate()
    throw error
  }

  return createDatabase(connection)
}
