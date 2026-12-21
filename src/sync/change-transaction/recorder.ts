import { getTableName } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import {
  recordedQueries,
  type Executor,
  type StatementWrite,
  type TypedQueries
} from '@/platform/database'
import { givenByName } from '@/utils/sync/given-by-name'

export type TableChanges = {
  changed: readonly SQLiteTable[]
  removed: readonly SQLiteTable[]
}

type RecordedTx = {
  queries: TypedQueries
  note: (write: StatementWrite) => void
  changes: () => TableChanges
}

export type ChangeRecorder = { open(tx: Executor): RecordedTx }

type Recorded = { changed: Set<SQLiteTable>; removed: Set<SQLiteTable> }

function tablesByName(tables: readonly SQLiteTable[]) {
  const entries = tables.map((table) => [getTableName(table), table] as const)

  return new Map(entries)
}

function recordInto(recorded: Recorded, by_name: ReadonlyMap<string, SQLiteTable>) {
  return (write: StatementWrite) => {
    const table = givenByName(by_name, write.table, 'a write touched')

    if (write.touched === 0) return

    const landed = write.verb === 'delete' ? recorded.removed : recorded.changed

    landed.add(table)
  }
}

export function changeRecorder(tables: readonly SQLiteTable[]): ChangeRecorder {
  const by_name = tablesByName(tables)

  function open(tx: Executor): RecordedTx {
    const recorded: Recorded = { changed: new Set(), removed: new Set() }
    const observe = recordInto(recorded, by_name)
    const queries = recordedQueries(tx, observe)
    const changes = () => ({ changed: [...recorded.changed], removed: [...recorded.removed] })

    return { queries, note: observe, changes }
  }

  return { open }
}
