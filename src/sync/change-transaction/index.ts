import { getTableName } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Database, Executor } from '@/platform/database'
import { createIsolatedHook } from '@/utils/event-hook'
import { givenByName } from '@/utils/sync/given-by-name'
import { clearTouched, takeTouched } from './touched'

export { markTouched, TOUCHED_TABLE } from './touched'

export type ChangeTransactions = {
  change: <T>(work: (tx: Executor) => Promise<T>) => Promise<T>
  on: (listener: (tables: readonly SQLiteTable[]) => void) => () => void
}

function tablesByName(tables: readonly SQLiteTable[]) {
  const entries = tables.map((table) => [getTableName(table), table] as const)

  return new Map(entries)
}

async function trackedWork<T>(tx: Executor, work: (tx: Executor) => Promise<T>) {
  await clearTouched(tx)

  const result = await work(tx)
  const names = await takeTouched(tx)

  return { result, names }
}

export function createChangeTransactions(
  db: Database,
  tables: readonly SQLiteTable[]
): ChangeTransactions {
  const by_name = tablesByName(tables)
  const touched = createIsolatedHook<readonly SQLiteTable[]>()

  async function change<T>(work: (tx: Executor) => Promise<T>): Promise<T> {
    const { result, names } = await db.transaction((tx) => trackedWork(tx, work))
    const tables_touched = names.map((name) => givenByName(by_name, name, 'a trigger recorded'))

    if (tables_touched.length > 0) void touched.emit(tables_touched)

    return result
  }

  return { change, on: touched.on }
}
