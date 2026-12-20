import { getTableName } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import {
  recordedQueries,
  type Executor,
  type StatementWrite,
  type TypedQueries
} from '@/platform/database'

export type TableChanges = {
  changed: readonly SQLiteTable[]
  removed: readonly SQLiteTable[]
}

export type RecordedTx = {
  queries: TypedQueries
  note(write: StatementWrite): void
  changes(): TableChanges
}

export type ChangeRecorder = { open(tx: Executor): RecordedTx }

type Recorded = { changed: Set<SQLiteTable>; removed: Set<SQLiteTable> }

export const NO_TABLE_CHANGES: TableChanges = { changed: [], removed: [] }

function tablesByName(tables: readonly SQLiteTable[]) {
  const entries = tables.map((table) => [getTableName(table), table] as const)

  return new Map(entries)
}

function knownTable(by_name: ReadonlyMap<string, SQLiteTable>, name: string) {
  const table = by_name.get(name)

  if (!table) throw new Error(`a write touched ${name}, which the engine was not given`)

  return table
}

function recordInto(recorded: Recorded, by_name: ReadonlyMap<string, SQLiteTable>) {
  return (write: StatementWrite) => {
    const table = knownTable(by_name, write.table)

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
