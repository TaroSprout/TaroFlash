import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { SQLWrapper } from 'drizzle-orm'
import type { Database, Executor } from '@/platform/database'
import { CONTEXT_ROW, CONTEXT_TABLE, journaled } from './context'
import { restoresFor, rewindJournal } from './restore'
import { shapesOf } from './shapes'
import { TOUCHED_TABLE } from './touched'
import { trackedChanges } from './transaction'
import { triggersFor } from './triggers'

export type ChangeCapture = {
  change: <T>(work: (tx: Executor) => Promise<T>) => Promise<T>
  on: (listener: (tables: readonly SQLiteTable[]) => void) => () => void
  journaled: <T>(tx: Executor, change_id: string, run: () => Promise<T>) => Promise<T>
  rewind: (tx: Executor, pending: SQLWrapper) => Promise<void>
}

async function installAll(tx: Executor, tables: readonly SQLiteTable[]) {
  const shapes = await shapesOf(tx, tables)
  const triggers = triggersFor(shapes)
  const statements = [CONTEXT_TABLE, CONTEXT_ROW, TOUCHED_TABLE, ...triggers]

  for (const statement of statements) await tx.exec(statement)

  return shapes
}

export async function installChangeCapture(
  db: Database,
  tables: readonly SQLiteTable[]
): Promise<ChangeCapture> {
  const shapes = await db.transaction((tx) => installAll(tx, tables))
  const restores = restoresFor(shapes)
  const { change, on } = trackedChanges(db, tables)

  return {
    change,
    on,
    journaled,
    rewind: (tx, pending) => rewindJournal(tx, pending, restores)
  }
}
