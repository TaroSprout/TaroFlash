import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Database, Executor, StatementWrite, TypedQueries } from '@/platform/database'
import { createIsolatedHook } from '@/utils/event-hook'
import { cascadeWidener } from './cascades'
import { changeRecorder, type ChangeRecorder } from './recorder'

export type ChangeTx = {
  queries: TypedQueries
  raw: Executor
  note: (write: StatementWrite) => void
}

export type ChangeTransactions = {
  change: <T>(work: (tx: ChangeTx) => Promise<T>) => Promise<T>
  on: (listener: (tables: readonly SQLiteTable[]) => void) => () => void
}

async function recordedWork<T>(
  recorder: ChangeRecorder,
  raw: Executor,
  work: (tx: ChangeTx) => Promise<T>
) {
  const { queries, note, changes } = recorder.open(raw)
  const result = await work({ queries, raw, note })

  return { result, changes: changes() }
}

export function createChangeTransactions(
  db: Database,
  tables: readonly SQLiteTable[]
): ChangeTransactions {
  const widen = cascadeWidener(tables)
  const recorder = changeRecorder(tables)
  const touched = createIsolatedHook<readonly SQLiteTable[]>()

  async function change<T>(work: (tx: ChangeTx) => Promise<T>): Promise<T> {
    const { result, changes } = await db.transaction((raw) => recordedWork(recorder, raw, work))
    const tables_touched = widen(changes)

    if (tables_touched.length > 0) void touched.emit(tables_touched)

    return result
  }

  return { change, on: touched.on }
}
